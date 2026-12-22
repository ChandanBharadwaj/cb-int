import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Random;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 40 · Design tic-tac-toe, then chess. One file holds both games, so you can see what carries over.
   Part 1, tic-tac-toe (the 10-minute warm-up), in the nested class TTT:
   - Mark, Player, Move  X or O; a player is a name and a mark; a move is a row, a column and a mark.
   - Board               an N x N grid of cells. It knows nothing about winning.
   - LineCounters        one counter per row, per column and per diagonal (+1 for X, -1 for O). A move changes 2 to
                         4 of them, so win detection is O(1) per move; a line is won when |counter| == N.
   - TicTacToe           the game: turn, status, history (for undo). Turn order, "cell taken", "outside the board"
                         and "game over" are refused with a reason.
   Part 2, chess (the same shape, grown):
   - Color, Position     value objects. Position is a record (file 0..7, rank 0..7), "e4" in text.
   - Piece, PieceType    a piece is an immutable value (type + colour). Each PieceType holds a MoveRule, a strategy
                         built from two blocks: Slider (walk a ray until blocked) and Leaper (fixed jumps). The pawn
                         has its own rule (one step, two from the start, diagonal captures, en passant, promotion).
   - Board               64 squares, plus "is this square attacked by colour c?" and "who attacks it?".
   - Move                from, to, piece, captured piece, a Flag (normal, double push, en passant, castles,
                         promotion) and the promotion type.
   - Game                turn, castling rights, en-passant square, half-move clock, status, and a history stack of
                         Undo records (the Command pattern: each entry has what is needed to unmake the move).
                         Legal moves = pseudo-legal moves that do not leave your own king attacked (make, test, unmake).
                         Castling is generated here, not in the king's rule, because it needs game history.
                         Status after every move: no legal moves -> CHECKMATE or STALEMATE; else CHECK or ACTIVE.
                         RESIGNED and DRAW (by agreement) come from players, not from moves.
   - ChessPlayer,        online play: a player is a name and a colour. The session checks seat, turn and version
     GameSession         under one lock, so two moves sent for the same turn cannot both be accepted.
                         UnsafeSession shows the race without the lock.
   - MoveChooser         an AI player is a strategy: RandomChooser, and Minimax (material count, a few plies).
   Checks in main: tic-tac-toe flows and counters against a full scan; perft (counting every legal move sequence
   to a fixed depth) on well-known positions; check, mate, stalemate, castling, en passant, promotion; refusal
   reasons; undo/redo back to the exact position; PGN text; and real threads. */
public class Chess {

    record Result(boolean ok, String message) {
        static Result yes(String m) { return new Result(true, m); }
        static Result no(String m) { return new Result(false, m); }
    }

    // =====================================================================================
    // Part 1: tic-tac-toe
    // =====================================================================================
    /** Tic-tac-toe's own small types, kept apart so chess can reuse the names Board and Move. */
    static final class TTT {
        enum Mark {
            X, O;
            Mark other() { return this == X ? O : X; }
            int sign() { return this == X ? 1 : -1; }
        }

        record Player(String name, Mark mark) {}

        /** One placed mark. The history keeps them, so undo knows which cell and which counters to reverse. */
        record Move(int row, int col, Mark mark) {}

        enum TttStatus { IN_PROGRESS, X_WON, O_WON, DRAW }

        /** An N x N grid of cells. It knows nothing about winning. */
        static final class Board {
            final int n;
            private final Mark[][] cells;
            Board(int n) { this.n = n; cells = new Mark[n][n]; }
            boolean inside(int r, int c) { return r >= 0 && c >= 0 && r < n && c < n; }
            Mark at(int r, int c) { return cells[r][c]; }
            void put(int r, int c, Mark m) { cells[r][c] = m; }
            Mark[][] snapshot() { Mark[][] s = new Mark[n][]; for (int i = 0; i < n; i++) s[i] = cells[i].clone(); return s; }
        }

        /** One counter per row, per column and per diagonal: +1 for X, -1 for O. A line is won when |counter| == n. */
        static final class LineCounters {
            private final int n;
            private final int[] rows, cols;
            private int diag, anti;
            LineCounters(int n) { this.n = n; rows = new int[n]; cols = new int[n]; }

            /** Adds (sign +1) or removes (sign -1) a move: changes 2 to 4 numbers, O(1). Returns true if its line is won. */
            boolean add(Move m, int sign) {
                int r = m.row(), c = m.col(), s = sign * m.mark().sign();
                rows[r] += s; cols[c] += s;
                if (r == c) diag += s;
                if (r + c == n - 1) anti += s;
                return Math.abs(rows[r]) == n || Math.abs(cols[c]) == n
                    || (r == c && Math.abs(diag) == n) || (r + c == n - 1 && Math.abs(anti) == n);
            }
        }

        /** The game: N x N, N in a row wins. Turn order and every bad move are refused with a reason. */
        static final class TicTacToe {
            final int n;
            final Player first, second;
            private final Board board;
            private final LineCounters counters;
            private final Deque<Move> history = new ArrayDeque<>();
            private Mark turn = Mark.X;
            private TttStatus status = TTT.TttStatus.IN_PROGRESS;

            TicTacToe(int n, Player first, Player second) {
                if (n < 3) throw new IllegalArgumentException("board must be at least 3 x 3");
                if (first.mark() != Mark.X || second.mark() != Mark.O) throw new IllegalArgumentException("X moves first");
                this.n = n; this.first = first; this.second = second;
                board = new Board(n); counters = new LineCounters(n);
            }

            Player toMove() { return turn == Mark.X ? first : second; }
            TttStatus status() { return status; }
            Mark at(int r, int c) { return board.at(r, c); }

            Result play(Player p, int r, int c) {
                if (status != TTT.TttStatus.IN_PROGRESS) return Result.no("game over: " + status);
                if (p.mark() != turn) return Result.no("not your turn: " + toMove().name() + " plays " + turn);
                if (!board.inside(r, c)) return Result.no("(" + r + "," + c + ") is outside the board");
                if (board.at(r, c) != null) return Result.no("(" + r + "," + c + ") is taken by " + board.at(r, c));
                Move m = new Move(r, c, turn);
                board.put(r, c, turn);
                history.push(m);
                if (counters.add(m, +1)) status = turn == Mark.X ? TTT.TttStatus.X_WON : TTT.TttStatus.O_WON;
                else if (history.size() == n * n) status = TTT.TttStatus.DRAW;
                turn = turn.other();
                return Result.yes(p.name() + " " + m.mark() + " at (" + r + "," + c + "): " + status);
            }

            Result undo() {
                if (history.isEmpty()) return Result.no("nothing to undo");
                Move m = history.pop();
                counters.add(m, -1);                 // the same counters, the other way
                board.put(m.row(), m.col(), null);
                turn = m.mark();
                status = TTT.TttStatus.IN_PROGRESS;
                return Result.yes("took back " + m.mark() + " at (" + m.row() + "," + m.col() + ")");
            }

            Mark[][] snapshot() { return board.snapshot(); }

            /** The slow way, for the tests: read every line, O(n^2). */
            static Mark scanWinner(Mark[][] g) {
                int n = g.length;
                for (int i = 0; i < n; i++) {
                    if (line(g, i, 0, 0, 1)) return g[i][0];
                    if (line(g, 0, i, 1, 0)) return g[0][i];
                }
                if (line(g, 0, 0, 1, 1)) return g[0][0];
                if (line(g, 0, n - 1, 1, -1)) return g[0][n - 1];
                return null;
            }
            private static boolean line(Mark[][] g, int r, int c, int dr, int dc) {
                Mark m = g[r][c];
                if (m == null) return false;
                for (int k = 1; k < g.length; k++) if (g[r + k * dr][c + k * dc] != m) return false;
                return true;
            }
        }
    }

    // =====================================================================================
    // Part 2: chess
    // =====================================================================================
    enum Color {
        WHITE, BLACK;
        Color opponent() { return this == WHITE ? BLACK : WHITE; }
        String title() { return this == WHITE ? "White" : "Black"; }
    }

    /** A square, as a value: file 0..7 is a..h, rank 0..7 is 1..8. */
    record Position(int file, int rank) {
        static Position of(String sq) {
            if (sq == null || sq.length() != 2) return null;
            Position p = new Position(sq.charAt(0) - 'a', sq.charAt(1) - '1');
            return p.inside() ? p : null;
        }
        boolean inside() { return file >= 0 && file < 8 && rank >= 0 && rank < 8; }
        Position plus(int df, int dr) { return new Position(file + df, rank + dr); }
        @Override public String toString() { return "" + (char) ('a' + file) + (char) ('1' + rank); }
    }

    /** How one kind of piece moves: a strategy. Pseudo-legal: it ignores whether the own king is left in check. */
    interface MoveRule {
        void generate(Board b, Position from, Piece p, Position enPassant, List<Move> out);
    }

    static final class Dirs {
        static final int[][] STRAIGHT = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        static final int[][] DIAGONAL = {{1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
        static final int[][] ALL = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}, {1, 1}, {1, -1}, {-1, 1}, {-1, -1}};
        static final int[][] KNIGHT = {{1, 2}, {2, 1}, {2, -1}, {1, -2}, {-1, -2}, {-2, -1}, {-2, 1}, {-1, 2}};
    }

    /** Rook, bishop, queen: walk each ray until the edge, an own piece (stop before) or an enemy (capture, stop). */
    record Slider(int[][] dirs) implements MoveRule {
        public void generate(Board b, Position from, Piece p, Position ep, List<Move> out) {
            for (int[] d : dirs) {
                for (Position to = from.plus(d[0], d[1]); to.inside(); to = to.plus(d[0], d[1])) {
                    Piece there = b.get(to);
                    if (there == null) { out.add(Move.of(from, to, p, null)); continue; }
                    if (there.color() != p.color()) out.add(Move.of(from, to, p, there));
                    break;
                }
            }
        }
    }

    /** Knight and king: a fixed list of jumps; nothing in between matters. */
    record Leaper(int[][] jumps) implements MoveRule {
        public void generate(Board b, Position from, Piece p, Position ep, List<Move> out) {
            for (int[] d : jumps) {
                Position to = from.plus(d[0], d[1]);
                if (!to.inside()) continue;
                Piece there = b.get(to);
                if (there == null || there.color() != p.color()) out.add(Move.of(from, to, p, there));
            }
        }
    }

    /** The pawn: forward to empty squares only, diagonal to captures only, plus its three special cases. */
    static final class PawnRule implements MoveRule {
        public void generate(Board b, Position from, Piece p, Position ep, List<Move> out) {
            int dir = p.color() == Color.WHITE ? 1 : -1, startRank = p.color() == Color.WHITE ? 1 : 6;
            int lastRank = p.color() == Color.WHITE ? 7 : 0;
            Position one = from.plus(0, dir);
            if (one.inside() && b.get(one) == null) {
                add(from, one, p, null, lastRank, out);
                Position two = from.plus(0, 2 * dir);
                if (from.rank() == startRank && b.get(two) == null)
                    out.add(new Move(from, two, p, null, Flag.DOUBLE_PUSH, null));
            }
            for (int df : new int[] {-1, 1}) {
                Position to = from.plus(df, dir);
                if (!to.inside()) continue;
                Piece there = b.get(to);
                if (there != null && there.color() != p.color()) add(from, to, p, there, lastRank, out);
                else if (there == null && to.equals(ep))
                    out.add(new Move(from, to, p, new Piece(PieceType.PAWN, p.color().opponent()), Flag.EN_PASSANT, null));
            }
        }
        private static void add(Position from, Position to, Piece p, Piece cap, int lastRank, List<Move> out) {
            if (to.rank() != lastRank) { out.add(Move.of(from, to, p, cap)); return; }
            // Read the four types here, not in a static field: PieceType is still being built when PawnRule is.
            for (PieceType t : List.of(PieceType.QUEEN, PieceType.ROOK, PieceType.BISHOP, PieceType.KNIGHT))
                out.add(new Move(from, to, p, cap, Flag.PROMOTION, t));
        }
    }

    enum PieceType {
        PAWN('p', 1, new PawnRule()),
        KNIGHT('n', 3, new Leaper(Dirs.KNIGHT)),
        BISHOP('b', 3, new Slider(Dirs.DIAGONAL)),
        ROOK('r', 5, new Slider(Dirs.STRAIGHT)),
        QUEEN('q', 9, new Slider(Dirs.ALL)),
        KING('k', 0, new Leaper(Dirs.ALL));       // castling is added by Game: it needs history

        final char letter;
        final int value;
        final MoveRule rule;
        PieceType(char letter, int value, MoveRule rule) { this.letter = letter; this.value = value; this.rule = rule; }
        static PieceType of(char c) {
            for (PieceType t : values()) if (t.letter == Character.toLowerCase(c)) return t;
            return null;
        }
        String noun() { return name().toLowerCase(); }
    }

    record Piece(PieceType type, Color color) {
        char fen() { return color == Color.WHITE ? Character.toUpperCase(type.letter) : type.letter; }
        @Override public String toString() { return color.title() + " " + type.noun(); }
    }

    enum Flag { NORMAL, DOUBLE_PUSH, EN_PASSANT, CASTLE_SHORT, CASTLE_LONG, PROMOTION }

    record Move(Position from, Position to, Piece piece, Piece captured, Flag flag, PieceType promotion) {
        static Move of(Position from, Position to, Piece p, Piece cap) { return new Move(from, to, p, cap, Flag.NORMAL, null); }
        /** Long algebraic, as engines write it: e2e4, e7e8q. */
        String uci() { return "" + from + to + (promotion == null ? "" : String.valueOf(promotion.letter)); }
        @Override public String toString() { return uci(); }
    }

    static final class Board {
        private final Piece[] sq = new Piece[64];
        Piece get(Position p) { return sq[p.rank() * 8 + p.file()]; }
        void set(Position p, Piece x) { sq[p.rank() * 8 + p.file()] = x; }
        Position kingOf(Color c) {
            for (int i = 0; i < 64; i++) if (sq[i] != null && sq[i].type() == PieceType.KING && sq[i].color() == c) return new Position(i % 8, i / 8);
            return null;
        }
        boolean attacked(Position target, Color by) { return attackerOf(target, by) != null; }

        /** One square from which a piece of colour `by` attacks `target`, or null. Looks outwards from the target. */
        Position attackerOf(Position target, Color by) {
            for (int[] d : Dirs.ALL) {
                boolean straight = d[0] == 0 || d[1] == 0;
                for (Position p = target.plus(d[0], d[1]); p.inside(); p = p.plus(d[0], d[1])) {
                    Piece x = get(p);
                    if (x == null) continue;
                    if (x.color() == by && (x.type() == PieceType.QUEEN
                            || x.type() == (straight ? PieceType.ROOK : PieceType.BISHOP))) return p;
                    break;
                }
            }
            for (int[] d : Dirs.KNIGHT) if (is(target.plus(d[0], d[1]), PieceType.KNIGHT, by)) return target.plus(d[0], d[1]);
            for (int[] d : Dirs.ALL) if (is(target.plus(d[0], d[1]), PieceType.KING, by)) return target.plus(d[0], d[1]);
            int back = by == Color.WHITE ? -1 : 1;     // a white pawn attacks upwards, so look one rank down
            for (int df : new int[] {-1, 1}) if (is(target.plus(df, back), PieceType.PAWN, by)) return target.plus(df, back);
            return null;
        }
        private boolean is(Position p, PieceType t, Color c) {
            if (!p.inside()) return false;
            Piece x = get(p);
            return x != null && x.type() == t && x.color() == c;
        }
    }

    enum Status { ACTIVE, CHECK, CHECKMATE, STALEMATE, RESIGNED, DRAW;
        boolean over() { return this == CHECKMATE || this == STALEMATE || this == RESIGNED || this == DRAW; }
    }

    /** One entry of the history stack: the move plus everything make() overwrote. Enough to unmake it exactly. */
    record Undo(Move move, int castling, Position enPassant, int halfmove, Status status, Color winner) {}

    static final class Game {
        static final String START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
        static final int W_SHORT = 1, W_LONG = 2, B_SHORT = 4, B_LONG = 8;

        final Board board = new Board();
        Color turn = Color.WHITE;
        int castling;                 // bits: W_SHORT, W_LONG, B_SHORT, B_LONG
        Position enPassant;           // the square a pawn skipped on the last move, or null
        int halfmove, fullmove = 1;   // half-moves since a capture or pawn move (for the 50-move rule); move number
        Status status = Status.ACTIVE;
        Color winner;
        private final Deque<Undo> history = new ArrayDeque<>();
        private final Deque<Move> redo = new ArrayDeque<>();
        private final List<String> sanLog = new ArrayList<>();
        private Color startTurn = Color.WHITE;
        private int startFullmove = 1;

        static Game start() { return fromFen(START); }

        static Game fromFen(String fen) {
            String[] f = fen.trim().split("\\s+");
            Game g = new Game();
            int rank = 7, file = 0;
            for (char ch : f[0].toCharArray()) {
                if (ch == '/') { rank--; file = 0; }
                else if (Character.isDigit(ch)) file += ch - '0';
                else { g.board.set(new Position(file++, rank), new Piece(PieceType.of(ch), Character.isUpperCase(ch) ? Color.WHITE : Color.BLACK)); }
            }
            g.turn = f[1].equals("w") ? Color.WHITE : Color.BLACK;
            for (char ch : f[2].toCharArray()) g.castling |= ch == 'K' ? W_SHORT : ch == 'Q' ? W_LONG : ch == 'k' ? B_SHORT : ch == 'q' ? B_LONG : 0;
            g.enPassant = Position.of(f[3]);
            if (f.length > 4) g.halfmove = Integer.parseInt(f[4]);
            if (f.length > 5) g.fullmove = Integer.parseInt(f[5]);
            g.startTurn = g.turn;
            g.startFullmove = g.fullmove;
            g.status = g.computeStatus();
            return g;
        }

        String fen() {
            StringBuilder s = new StringBuilder();
            for (int r = 7; r >= 0; r--) {
                int empty = 0;
                for (int f = 0; f < 8; f++) {
                    Piece p = board.get(new Position(f, r));
                    if (p == null) { empty++; continue; }
                    if (empty > 0) { s.append(empty); empty = 0; }
                    s.append(p.fen());
                }
                if (empty > 0) s.append(empty);
                if (r > 0) s.append('/');
            }
            String c = ((castling & W_SHORT) != 0 ? "K" : "") + ((castling & W_LONG) != 0 ? "Q" : "")
                     + ((castling & B_SHORT) != 0 ? "k" : "") + ((castling & B_LONG) != 0 ? "q" : "");
            return s + " " + (turn == Color.WHITE ? "w" : "b") + " " + (c.isEmpty() ? "-" : c) + " "
                + (enPassant == null ? "-" : enPassant.toString()) + " " + halfmove + " " + fullmove;
        }

        boolean inCheck(Color c) { return board.attacked(board.kingOf(c), c.opponent()); }

        // ---------------------------------------------------------------- move generation
        List<Move> pseudoMoves(Color c) {
            List<Move> out = new ArrayList<>();
            for (int i = 0; i < 64; i++) {
                Position from = new Position(i % 8, i / 8);
                Piece p = board.get(from);
                if (p == null || p.color() != c) continue;
                p.type().rule.generate(board, from, p, enPassant, out);
                if (p.type() == PieceType.KING) castles(from, p, out);
            }
            return out;
        }

        /** Castling: rights not lost (king and that rook never moved), squares between empty, king not in check,
            and the two squares the king crosses and lands on not attacked. */
        private void castles(Position k, Piece king, List<Move> out) {
            Color c = king.color();
            int r = c == Color.WHITE ? 0 : 7;
            if (!k.equals(new Position(4, r))) return;
            if (castleProblem(c, true) == null) out.add(new Move(k, new Position(6, r), king, null, Flag.CASTLE_SHORT, null));
            if (castleProblem(c, false) == null) out.add(new Move(k, new Position(2, r), king, null, Flag.CASTLE_LONG, null));
        }

        /** Why this castling is not allowed now, or null if it is. Used by the generator and by why(). */
        String castleProblem(Color c, boolean shortSide) {
            int r = c == Color.WHITE ? 0 : 7;
            int right = c == Color.WHITE ? (shortSide ? W_SHORT : W_LONG) : (shortSide ? B_SHORT : B_LONG);
            String side = shortSide ? "short (O-O)" : "long (O-O-O)";
            if ((castling & right) == 0) return "no " + side + " castling right: the king or that rook has already moved";
            int[] between = shortSide ? new int[] {5, 6} : new int[] {1, 2, 3};
            for (int f : between) {
                Position p = new Position(f, r);
                if (board.get(p) != null) return side + " castling needs " + p + " empty; the " + board.get(p) + " is there";
            }
            Position king = new Position(4, r);
            Position by = board.attackerOf(king, c.opponent());
            if (by != null) return "you cannot castle out of check (the " + board.get(by) + " on " + by + " attacks " + king + ")";
            for (int f : shortSide ? new int[] {5, 6} : new int[] {3, 2}) {
                Position p = new Position(f, r);
                by = board.attackerOf(p, c.opponent());
                if (by != null) return "the king may not cross or land on an attacked square: " + p + " is attacked by the " + board.get(by) + " on " + by;
            }
            return null;
        }

        /** Legal = pseudo-legal and the mover's king is not attacked afterwards. Make, test, unmake. */
        List<Move> legalMoves() {
            List<Move> out = new ArrayList<>();
            Color me = turn;
            for (Move m : pseudoMoves(me)) {
                make(m);
                if (!board.attacked(board.kingOf(me), me.opponent())) out.add(m);
                unmake();
            }
            return out;
        }

        List<Move> legalMovesFrom(Position from) {
            List<Move> out = new ArrayList<>();
            for (Move m : legalMoves()) if (m.from().equals(from)) out.add(m);
            return out;
        }

        // ---------------------------------------------------------------- make / unmake (the command)
        void make(Move m) {
            history.push(new Undo(m, castling, enPassant, halfmove, status, winner));
            Color me = m.piece().color();
            board.set(m.from(), null);
            if (m.flag() == Flag.EN_PASSANT) board.set(new Position(m.to().file(), m.from().rank()), null);
            board.set(m.to(), m.promotion() == null ? m.piece() : new Piece(m.promotion(), me));
            int r = m.from().rank();
            if (m.flag() == Flag.CASTLE_SHORT) moveRook(new Position(7, r), new Position(5, r));
            if (m.flag() == Flag.CASTLE_LONG) moveRook(new Position(0, r), new Position(3, r));
            if (m.piece().type() == PieceType.KING) castling &= me == Color.WHITE ? ~(W_SHORT | W_LONG) : ~(B_SHORT | B_LONG);
            castling &= ~cornerRight(m.from()) & ~cornerRight(m.to());   // a rook moved, or was captured at home
            enPassant = m.flag() == Flag.DOUBLE_PUSH ? new Position(m.from().file(), (m.from().rank() + m.to().rank()) / 2) : null;
            halfmove = m.piece().type() == PieceType.PAWN || m.captured() != null ? 0 : halfmove + 1;
            if (me == Color.BLACK) fullmove++;
            turn = me.opponent();
        }

        void unmake() {
            Undo u = history.pop();
            Move m = u.move();
            Color me = m.piece().color();
            turn = me;
            if (me == Color.BLACK) fullmove--;
            board.set(m.from(), m.piece());                            // a promoted piece turns back into the pawn
            if (m.flag() == Flag.EN_PASSANT) {
                board.set(m.to(), null);
                board.set(new Position(m.to().file(), m.from().rank()), m.captured());
            } else board.set(m.to(), m.captured());
            int r = m.from().rank();
            if (m.flag() == Flag.CASTLE_SHORT) moveRook(new Position(5, r), new Position(7, r));
            if (m.flag() == Flag.CASTLE_LONG) moveRook(new Position(3, r), new Position(0, r));
            castling = u.castling(); enPassant = u.enPassant(); halfmove = u.halfmove(); status = u.status(); winner = u.winner();
        }

        private void moveRook(Position from, Position to) { board.set(to, board.get(from)); board.set(from, null); }

        private static int cornerRight(Position p) {
            if (p.equals(new Position(7, 0))) return W_SHORT;
            if (p.equals(new Position(0, 0))) return W_LONG;
            if (p.equals(new Position(7, 7))) return B_SHORT;
            if (p.equals(new Position(0, 7))) return B_LONG;
            return 0;
        }

        Status computeStatus() {
            boolean check = inCheck(turn), none = legalMoves().isEmpty();
            return none ? (check ? Status.CHECKMATE : Status.STALEMATE) : (check ? Status.CHECK : Status.ACTIVE);
        }

        // ---------------------------------------------------------------- what players call
        /** A player's move in long algebraic form ("e2e4", "e7e8q"). Refused with a reason if illegal. */
        Result play(String uci) {
            if (uci == null || uci.length() < 4) return Result.no("write a move as from-square and to-square, like e2e4");
            Position from = Position.of(uci.substring(0, 2)), to = Position.of(uci.substring(2, 4));
            if (from == null || to == null) return Result.no(uci + " is not a square pair on the board");
            PieceType promo = uci.length() > 4 ? PieceType.of(uci.charAt(4)) : null;
            return play(from, to, promo);
        }

        Result play(Position from, Position to, PieceType promo) {
            if (status.over()) return Result.no("the game is over: " + status);
            for (Move m : legalMovesFrom(from)) {
                if (!m.to().equals(to)) continue;
                if (m.flag() == Flag.PROMOTION && m.promotion() != (promo == null ? PieceType.QUEEN : promo)) continue;
                String san = san(m);
                apply(m, san);
                redo.clear();                     // a new move ends the old future
                return Result.yes(san + (status == Status.ACTIVE ? "" : ": " + status));
            }
            return Result.no(why(from, to));
        }

        private void apply(Move m, String san) {
            Color me = turn;
            make(m);
            sanLog.add(san);
            status = computeStatus();
            winner = status == Status.CHECKMATE ? me : null;
        }

        Result undo() {
            if (status == Status.RESIGNED || status == Status.DRAW) return Result.no("the game was ended by the players");
            if (history.isEmpty()) return Result.no("nothing to undo");
            Move m = history.peek().move();
            unmake();
            sanLog.remove(sanLog.size() - 1);
            redo.push(m);
            return Result.yes("took back " + m.uci());
        }

        Result redo() {
            if (redo.isEmpty()) return Result.no("nothing to redo");
            Move m = redo.pop();
            apply(m, san(m));
            return Result.yes("replayed " + m.uci());
        }

        Result resign(Color who) {
            if (status.over()) return Result.no("the game is over: " + status);
            status = Status.RESIGNED; winner = who.opponent();
            return Result.yes(who.title() + " resigns; " + winner.title() + " wins");
        }

        Result agreeDraw() {
            if (status.over()) return Result.no("the game is over: " + status);
            status = Status.DRAW; winner = null;
            return Result.yes("draw by agreement");
        }

        int historySize() { return history.size(); }
        int redoSize() { return redo.size(); }

        // ---------------------------------------------------------------- explaining a refusal
        String why(Position from, Position to) {
            Piece p = board.get(from);
            if (p == null) return "there is no piece on " + from;
            if (p.color() != turn) return "the " + p.type().noun() + " on " + from + " is " + p.color().title() + "'s; it is " + turn.title() + "'s turn";
            Piece there = board.get(to);
            if (there != null && there.color() == turn) return "your own " + there.type().noun() + " is on " + to;
            if (p.type() == PieceType.KING && from.rank() == to.rank() && Math.abs(to.file() - from.file()) == 2) {
                String c = castleProblem(turn, to.file() == 6);
                if (c != null) return c;
            }
            Move found = null;
            for (Move m : pseudoMoves(turn)) if (m.from().equals(from) && m.to().equals(to)) { found = m; break; }
            if (found == null) return "a " + p.type().noun() + " cannot move from " + from + " to " + to + ": " + shape(p.type());
            Position king = p.type() == PieceType.KING ? to : board.kingOf(turn);
            boolean wasInCheck = inCheck(turn);
            make(found);
            Position by = board.attackerOf(king, turn);   // turn is now the opponent
            Piece attacker = by == null ? null : board.get(by);
            unmake();
            String a = attacker == null ? "an enemy piece" : "the " + attacker.type().noun() + " on " + by;
            if (p.type() == PieceType.KING) return "the king may not move into check: " + to + " is attacked by " + a;
            if (wasInCheck) return "you are in check, and " + from + "-" + to + " does not stop " + a;
            return "the " + p.type().noun() + " on " + from + " is pinned: moving it would expose your king on " + king + " to " + a;
        }

        private static String shape(PieceType t) {
            return switch (t) {
                case PAWN -> "a pawn moves straight ahead to an empty square and captures one square diagonally";
                case KNIGHT -> "a knight jumps in an L, two squares one way and one to the side";
                case BISHOP -> "a bishop moves diagonally, and the path must be clear";
                case ROOK -> "a rook moves along a rank or a file, and the path must be clear";
                case QUEEN -> "a queen moves like a rook or a bishop, and the path must be clear";
                case KING -> "a king moves one square in any direction";
            };
        }

        // ---------------------------------------------------------------- notation
        /** Standard algebraic notation (SAN), as in printed games and PGN: Nf3, exd6, O-O, e8=Q+, Qh4#. */
        String san(Move m) {
            String s;
            if (m.flag() == Flag.CASTLE_SHORT) s = "O-O";
            else if (m.flag() == Flag.CASTLE_LONG) s = "O-O-O";
            else {
                StringBuilder b = new StringBuilder();
                PieceType t = m.piece().type();
                if (t == PieceType.PAWN) { if (m.captured() != null) b.append((char) ('a' + m.from().file())); }
                else {
                    b.append(Character.toUpperCase(t.letter));
                    boolean clash = false, sameFile = false, sameRank = false;
                    for (Move o : legalMoves()) {
                        if (o.piece().type() != t || !o.to().equals(m.to()) || o.from().equals(m.from())) continue;
                        clash = true;
                        sameFile |= o.from().file() == m.from().file();
                        sameRank |= o.from().rank() == m.from().rank();
                    }
                    if (clash) {
                        if (!sameFile) b.append((char) ('a' + m.from().file()));
                        else if (!sameRank) b.append((char) ('1' + m.from().rank()));
                        else b.append(m.from());
                    }
                }
                if (m.captured() != null) b.append('x');
                b.append(m.to());
                if (m.promotion() != null) b.append('=').append(Character.toUpperCase(m.promotion().letter));
                s = b.toString();
            }
            make(m);
            Color them = turn;
            String suffix = inCheck(them) ? (legalMoves().isEmpty() ? "#" : "+") : "";
            unmake();
            return s + suffix;
        }

        /** The moves so far as PGN movetext: "1. e4 e5 2. Nf3". (Tag pairs such as [Event] are left out.) */
        String pgn() {
            StringBuilder b = new StringBuilder();
            int no = startFullmove;
            for (int i = 0; i < sanLog.size(); i++) {
                boolean white = (startTurn == Color.WHITE) == (i % 2 == 0);
                if (white) b.append(i == 0 ? "" : " ").append(no).append(". ");
                else if (i == 0) b.append(no).append("... ");
                else b.append(' ');
                b.append(sanLog.get(i));
                if (!white) no++;
            }
            if (status == Status.CHECKMATE) b.append(winner == Color.WHITE ? " 1-0" : " 0-1");
            return b.toString();
        }

        long perft(int depth) {
            if (depth == 0) return 1;
            long n = 0;
            for (Move m : legalMoves()) {
                make(m);
                n += perft(depth - 1);
                unmake();
            }
            return n;
        }
    }

    // =====================================================================================
    // Online play: two moves arrive for the same game at once
    // =====================================================================================
    record ChessPlayer(String name, Color color) {}

    static final class GameSession {
        private final Game game;
        private final ChessPlayer white, black;
        private long version;                      // +1 per accepted move; the client sends the one it saw
        GameSession(Game g, ChessPlayer white, ChessPlayer black) { game = g; this.white = white; this.black = black; }

        /** Check and act under one lock: seat, turn, version, then the move itself. */
        synchronized Result submit(ChessPlayer who, long seenVersion, String uci) {
            if (!who.equals(white) && !who.equals(black)) return Result.no(who.name() + " is not playing in this game");
            if (game.turn != who.color()) return Result.no("not your turn");
            if (seenVersion != version) return Result.no("stale: the game is at version " + version + ", you saw " + seenVersion);
            Result r = game.play(uci);
            if (r.ok()) version++;
            return r;
        }
        synchronized long version() { return version; }
        synchronized Color turn() { return game.turn; }
        synchronized List<Move> legal() { return game.legalMoves(); }
        synchronized int plies() { return game.historySize(); }
        synchronized boolean over() { return game.status.over(); }
    }

    /** The same checks without the lock; a barrier between check and act makes the race happen every time. */
    static final class UnsafeSession {
        final Game game;
        long version;
        final CyclicBarrier bothChecked;
        UnsafeSession(Game g, int threads) { game = g; bothChecked = new CyclicBarrier(threads); }
        Result submit(Color who, long seen, String uci) throws Exception {
            boolean ok = game.turn == who && seen == version;      // check
            bothChecked.await();
            if (!ok) return Result.no("refused");
            Piece p = game.board.get(Position.of(uci.substring(0, 2)));
            synchronized (this) {                                   // only so the board itself is not corrupted
                game.board.set(Position.of(uci.substring(2, 4)), p);
                game.board.set(Position.of(uci.substring(0, 2)), null);
                version++;
            }
            return Result.yes(uci);                                 // act: both threads get here
        }
    }

    // =====================================================================================
    // AI players are strategies
    // =====================================================================================
    interface MoveChooser { Move choose(Game g); }

    record RandomChooser(Random rnd) implements MoveChooser {
        public Move choose(Game g) { List<Move> ms = g.legalMoves(); return ms.get(rnd.nextInt(ms.size())); }
    }

    /** Minimax (written as negamax) to a fixed depth, counting material. Enough to find a mate in one. */
    record Minimax(int depth) implements MoveChooser {
        static final int MATE = 100_000;
        public Move choose(Game g) {
            Move best = null;
            int bestScore = Integer.MIN_VALUE;
            for (Move m : g.legalMoves()) {
                g.make(m);
                int s = -search(g, depth - 1);
                g.unmake();
                if (s > bestScore) { bestScore = s; best = m; }
            }
            return best;
        }
        private int search(Game g, int d) {
            List<Move> ms = g.legalMoves();
            if (ms.isEmpty()) return g.inCheck(g.turn) ? -MATE : 0;   // mated: worst; stalemate: a draw
            if (d == 0) return material(g);
            int best = Integer.MIN_VALUE;
            for (Move m : ms) { g.make(m); best = Math.max(best, -search(g, d - 1)); g.unmake(); }
            return best;
        }
        private static int material(Game g) {
            int s = 0;
            for (int i = 0; i < 64; i++) {
                Piece p = g.board.get(new Position(i % 8, i / 8));
                if (p != null) s += p.color() == g.turn ? p.type().value : -p.type().value;
            }
            return s;
        }
    }

    // =====================================================================================
    // Checks
    // =====================================================================================
    static void ticTacToe() {
        TTT.Player asha = new TTT.Player("Asha", TTT.Mark.X), ben = new TTT.Player("Ben", TTT.Mark.O);
        TTT.TicTacToe t = new TTT.TicTacToe(3, asha, ben);
        assert t.play(ben, 0, 0).message().startsWith("not your turn");
        assert t.play(asha, 1, 1).ok();
        assert t.play(ben, 1, 1).message().contains("taken by X");
        assert t.play(ben, 3, 0).message().contains("outside");
        assert t.play(ben, 0, 0).ok();
        assert t.play(asha, 0, 2).ok();
        assert t.play(ben, 2, 2).ok();
        assert t.play(asha, 2, 0).ok();                       // X on the anti-diagonal: (0,2) (1,1) (2,0)
        assert t.status() == TTT.TttStatus.X_WON;
        assert t.play(ben, 1, 0).message().startsWith("game over");
        assert t.undo().ok() && t.status() == TTT.TttStatus.IN_PROGRESS && t.toMove() == asha;

        TTT.TicTacToe d = new TTT.TicTacToe(3, asha, ben);            // X O X / X O O / O X X: a draw
        int[][] order = {{0, 0}, {0, 1}, {0, 2}, {1, 1}, {1, 0}, {1, 2}, {2, 1}, {2, 0}, {2, 2}};
        for (int i = 0; i < order.length; i++) assert d.play(i % 2 == 0 ? asha : ben, order[i][0], order[i][1]).ok();
        assert d.status() == TTT.TttStatus.DRAW : d.status();

        Random rnd = new Random(40);
        int games = 0, moves = 0;
        for (int g = 0; g < 3000; g++) {
            int n = 3 + rnd.nextInt(4);
            TTT.TicTacToe r = new TTT.TicTacToe(n, asha, ben);
            while (r.status() == TTT.TttStatus.IN_PROGRESS) {
                int cell = rnd.nextInt(n * n);
                if (r.at(cell / n, cell % n) != null) continue;
                assert r.play(r.toMove(), cell / n, cell % n).ok();
                moves++;
                TTT.Mark w = TTT.TicTacToe.scanWinner(r.snapshot());
                TTT.TttStatus expect = w == TTT.Mark.X ? TTT.TttStatus.X_WON : w == TTT.Mark.O ? TTT.TttStatus.O_WON
                    : r.status() == TTT.TttStatus.DRAW ? TTT.TttStatus.DRAW : TTT.TttStatus.IN_PROGRESS;
                assert r.status() == expect : "counters disagree with the full scan";
                if (rnd.nextInt(10) == 0) { assert r.undo().ok(); assert TTT.TicTacToe.scanWinner(r.snapshot()) == null; }
            }
            games++;
        }
        System.out.println("tic-tac-toe: turn order, taken, outside, game over refused; X wins on a diagonal; draw; undo; "
            + games + " random games (3x3 to 6x6, " + moves + " moves): counters always match a full scan: OK");
    }

    static final String KIWIPETE = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    static final String POS3 = "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1";
    static final String POS4 = "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1";
    static final String POS5 = "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8";

    static void perft() {
        long t0 = System.nanoTime();
        Game s = Game.start();
        assert s.perft(1) == 20 && s.perft(2) == 400 && s.perft(3) == 8_902 && s.perft(4) == 197_281;
        Game k = Game.fromFen(KIWIPETE);
        assert k.perft(1) == 48 && k.perft(2) == 2_039 && k.perft(3) == 97_862;
        Game p3 = Game.fromFen(POS3);
        assert p3.perft(1) == 14 && p3.perft(2) == 191 && p3.perft(3) == 2_812 && p3.perft(4) == 43_238;
        Game p4 = Game.fromFen(POS4);
        assert p4.perft(1) == 6 && p4.perft(2) == 264 && p4.perft(3) == 9_467;
        Game p5 = Game.fromFen(POS5);
        assert p5.perft(1) == 44 && p5.perft(2) == 1_486 && p5.perft(3) == 62_379;
        for (Game g : new Game[] {s, k, p3, p4, p5}) assert g.historySize() == 0;
        System.out.printf("perft: start 20 / 400 / 8,902 / 197,281; Kiwipete 48 / 2,039 / 97,862; position 3 14 / 191 / 2,812 / 43,238; "
            + "position 4 6 / 264 / 9,467; position 5 44 / 1,486 / 62,379: OK (%d ms)%n", (System.nanoTime() - t0) / 1_000_000);
    }

    static void rules() {
        // Fool's mate: the fastest checkmate.
        Game g = Game.start();
        for (String m : "f2f3 e7e5 g2g4".split(" ")) assert g.play(m).ok();
        Result r = g.play("d8h4");
        assert r.ok() && r.message().equals("Qh4#: CHECKMATE") : r;
        assert g.status == Status.CHECKMATE && g.winner == Color.BLACK;
        assert g.pgn().equals("1. f3 e5 2. g4 Qh4# 0-1") : g.pgn();
        assert g.play("a2a3").message().startsWith("the game is over");

        // The same position holds a mate in one (Qe8#) and a stalemate trap (Qf7).
        String trap = "7k/4Q3/6K1/8/8/8/8/8 w - - 0 1";
        Game m1 = Game.fromFen(trap);
        assert m1.play("e7e8").message().equals("Qe8#: CHECKMATE");
        Game st = Game.fromFen(trap);
        assert st.play("e7f7").ok() && st.status == Status.STALEMATE && st.winner == null;

        // Check: the side in check must answer it.
        Game c = Game.fromFen("4k3/8/8/8/8/8/3q4/R3K3 w Q - 0 1");
        assert c.status == Status.CHECK;
        assert c.play("a1a8").message().startsWith("you are in check") : c.why(Position.of("a1"), Position.of("a8"));
        assert c.play("e1d2").ok() && c.status == Status.ACTIVE;              // the king takes the queen

        // A pinned piece, and a pinned piece that may still move along the pin.
        String pin = "4k3/4r3/8/b7/8/8/3NR3/4K3 w - - 0 1";
        Game p = Game.fromFen(pin);
        assert p.legalMovesFrom(Position.of("d2")).isEmpty();
        assert p.play("d2f3").message().equals("the knight on d2 is pinned: moving it would expose your king on e1 to the bishop on a5");
        assert p.legalMovesFrom(Position.of("e2")).size() == 5;                // e3, e4, e5, e6, xe7
        assert p.play("e2d2").message().contains("own knight");
        assert p.play("e2f2").message().startsWith("the rook on e2 is pinned");
        assert p.play("e1f1").ok();                                           // the king steps aside

        // Castling: allowed, refused through an attacked square, refused after the king has moved.
        String cs = "r3k2r/8/8/8/2b5/8/8/R3K2R w KQkq - 0 1";
        Game k = Game.fromFen(cs);
        assert k.play("e1g1").message().equals("the king may not cross or land on an attacked square: f1 is attacked by the Black bishop on c4");
        assert k.play("e1c1").ok() && k.board.get(Position.of("d1")).type() == PieceType.ROOK && k.board.get(Position.of("a1")) == null;
        assert k.fen().startsWith("r3k2r/8/8/8/2b5/8/8/2KR3R b kq ");
        assert k.undo().ok() && k.fen().equals(cs);
        Game k2 = Game.fromFen(cs);
        for (String m : "e1d1 a8b8 d1e1 b8a8".split(" ")) assert k2.play(m).ok();
        assert k2.play("e1c1").message().startsWith("no long (O-O-O) castling right");
        Game k3 = Game.fromFen("r3k2r/8/8/8/8/8/8/R3KB1R w KQkq - 0 1");
        assert k3.play("e1g1").message().contains("f1 empty");
        Game k4 = Game.fromFen("r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1");
        assert k4.play("e1g1").message().startsWith("you cannot castle out of check");
        Game k5 = Game.fromFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");      // capturing a rook removes its right
        assert k5.play("a1a8").ok() && k5.fen().split(" ")[2].equals("Kk");

        // En passant: only straight after the double step, and undo puts the captured pawn back.
        Game e = Game.start();
        for (String m : "e2e4 a7a6 e4e5 d7d5".split(" ")) assert e.play(m).ok();
        assert e.fen().split(" ")[3].equals("d6");
        String before = e.fen();
        assert e.play("e5d6").message().equals("exd6");
        assert e.board.get(Position.of("d5")) == null && e.board.get(Position.of("d6")).type() == PieceType.PAWN;
        assert e.undo().ok() && e.fen().equals(before);
        assert e.play("h2h3").ok() && e.play("h7h6").ok();
        assert e.play("e5d6").message().startsWith("a pawn cannot move");          // the chance has passed

        // Promotion, including to a knight, and undo turns the queen back into a pawn.
        Game pr = Game.fromFen("8/P7/8/8/8/8/8/k6K w - - 0 1");
        assert pr.play("a7a8").message().equals("a8=Q+: CHECK");
        assert pr.board.get(Position.of("a8")).type() == PieceType.QUEEN;
        assert pr.undo().ok() && pr.board.get(Position.of("a7")).type() == PieceType.PAWN;
        assert pr.play("a7a8n").ok() && pr.board.get(Position.of("a8")).type() == PieceType.KNIGHT;

        // Other refusals, resign and draw.
        Game o = Game.start();
        assert o.play("e7e5").message().equals("the pawn on e7 is Black's; it is White's turn");
        assert o.play("e3e4").message().equals("there is no piece on e3");
        assert o.play("g1g3").message().startsWith("a knight cannot move");
        assert o.play("f1c4").message().startsWith("a bishop cannot move");
        assert o.resign(Color.WHITE).ok() && o.status == Status.RESIGNED && o.winner == Color.BLACK;
        assert !o.undo().ok() && !o.agreeDraw().ok();
        Game dr = Game.start();
        assert dr.agreeDraw().ok() && dr.status == Status.DRAW && !dr.play("e2e4").ok();

        // SAN details: disambiguation by file, and PGN text.
        Game n = Game.fromFen("4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1");
        assert n.san(n.legalMovesFrom(Position.of("b1")).stream().filter(x -> x.to().equals(Position.of("d2"))).findFirst().get()).equals("Nbd2");
        Game op = Game.start();
        for (String m : "e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 e1g1".split(" ")) assert op.play(m).ok();
        assert op.pgn().equals("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. O-O") : op.pgn();

        // An AI player is a strategy: minimax finds the mate in one and not the stalemate.
        Game ai = Game.fromFen(trap);
        Move best = new Minimax(2).choose(ai);
        assert ai.play(best.uci()).ok() && ai.status == Status.CHECKMATE : best;
        System.out.println("rules: fool's mate, mate in one vs stalemate, check must be answered, pins, castling (allowed, through attack, "
            + "rights lost, blocked, out of check, rook captured), en passant (then expired), promotion, refusal reasons, resign, draw, SAN/PGN, minimax: OK");
    }

    static void undoRedo() {
        Random rnd = new Random(7);
        int plies = 0, games = 0;
        for (int g = 0; g < 40; g++) {
            Game game = Game.start();
            List<String> fens = new ArrayList<>();
            fens.add(game.fen());
            MoveChooser ch = new RandomChooser(rnd);
            while (!game.status.over() && game.historySize() < 160) {
                assert game.play(ch.choose(game).uci()).ok();
                fens.add(game.fen());
            }
            int n = game.historySize();
            for (int i = n; i > 0; i--) { assert game.undo().ok(); assert game.fen().equals(fens.get(i - 1)); }
            assert !game.undo().ok() && game.redoSize() == n;
            for (int i = 1; i <= n; i++) { assert game.redo().ok(); assert game.fen().equals(fens.get(i)); }
            assert !game.redo().ok();
            if (n >= 2) {
                game.undo(); game.undo();
                assert game.redoSize() == 2;
                assert game.play(game.legalMoves().get(0).uci()).ok() && game.redoSize() == 0;   // a new move clears redo
            }
            plies += n; games++;
        }
        System.out.println("undo/redo: " + games + " random games, " + plies + " moves undone and redone; the position (FEN) matches at every step; a new move clears redo: OK");
    }

    static void threads() throws Exception {
        int rounds = 400, accepted = 0;
        Random rnd = new Random(11);
        ChessPlayer asha = new ChessPlayer("Asha", Color.WHITE), ben = new ChessPlayer("Ben", Color.BLACK);
        GameSession s = new GameSession(Game.start(), asha, ben);
        assert s.submit(new ChessPlayer("Eve", Color.WHITE), 0, "e2e4").message().equals("Eve is not playing in this game");
        for (int round = 0; round < rounds; round++) {
            if (s.over() || s.plies() > 120) s = new GameSession(Game.start(), asha, ben);
            List<Move> legal = s.legal();
            ChessPlayer mover = s.turn() == Color.WHITE ? asha : ben, other = mover == asha ? ben : asha;
            long v = s.version();
            int plies = s.plies();
            String a = legal.get(rnd.nextInt(legal.size())).uci(), b = legal.get(rnd.nextInt(legal.size())).uci();
            GameSession ss = s;
            CyclicBarrier go = new CyclicBarrier(3);
            AtomicInteger ok = new AtomicInteger();
            Thread[] t = {
                new Thread(() -> { await(go); if (ss.submit(mover, v, a).ok()) ok.incrementAndGet(); }),             // tab 1
                new Thread(() -> { await(go); if (ss.submit(mover, v, b).ok()) ok.incrementAndGet(); }),             // tab 2, same player
                new Thread(() -> { await(go); if (ss.submit(other, v, "e7e5").ok()) ok.incrementAndGet(); })    // the other player, too early
            };
            for (Thread x : t) x.start();
            for (Thread x : t) x.join();
            assert ok.get() == 1 : "round " + round + ": " + ok.get() + " moves accepted for one turn";
            assert s.plies() == plies + 1 && s.version() == v + 1 && s.turn() == mover.color().opponent();
            accepted += ok.get();
        }
        System.out.println("threads: " + rounds + " turns, 3 threads each (two tabs of the player to move, and the opponent): exactly one move accepted per turn ("
            + accepted + " in all): OK");

        UnsafeSession u = new UnsafeSession(Game.start(), 2);
        AtomicInteger both = new AtomicInteger();
        Thread x = new Thread(() -> { try { if (u.submit(Color.WHITE, 0, "e2e4").ok()) both.incrementAndGet(); } catch (Exception e) { throw new RuntimeException(e); } });
        Thread y = new Thread(() -> { try { if (u.submit(Color.WHITE, 0, "d2d4").ok()) both.incrementAndGet(); } catch (Exception e) { throw new RuntimeException(e); } });
        x.start(); y.start(); x.join(); y.join();
        assert both.get() == 2;
        System.out.println("for comparison: no lock, both tabs passed the turn and version check, and White moved twice (e4 and d4) in one turn");
    }

    static void await(CyclicBarrier b) { try { b.await(); } catch (Exception e) { throw new RuntimeException(e); } }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        ticTacToe();
        perft();
        rules();
        undoRedo();
        threads();
        System.out.println("Chess: OK");
    }
}
