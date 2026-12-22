import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.atomic.AtomicInteger;

/* Page 41 · Design snake and ladder. A small design kept small, with the right parts pluggable.
   - Jump          one record for snakes AND ladders: from a cell to a cell. Down is a snake, up is a ladder.
                   They behave the same way (land on `from`, move to `to`), so two classes would add nothing.
   - Board         a size (100) and a map from cell to Jump. Cells are plain ints 1..size; no Cell objects.
                   Tokens start on 0, off the board. Built only through Board.Builder, which checks the
                   configuration and reports every problem at once.
   - Dice          a strategy interface. RandomDice takes an injected java.util.Random (seed it in tests),
                   FixedDice replays a list of rolls (a "loaded" die for tests and demos).
   - EndRule       what happens when a roll goes past the last cell: EXACT (stay), BOUNCE (bounce back),
                   OVERSHOOT_WINS. An enum with behaviour: a closed set of strategies.
   - Rules         the house rules as data: end rule, "a 6 gives another turn", "three 6s in a row forfeit
                   the turn", and "play on for 2nd, 3rd ... place".
   - Player, Move  records. A Move is what one roll did; the game keeps them as its history.
   - Game          NOT_STARTED -> IN_PROGRESS -> FINISHED. Players join before the start; the turn order is a
                   queue (front = player to roll). roll(player) refuses with a reason: not started, game over,
                   not your turn. Every check comes before any change.
   - GameSession   online play: roll(player, seenVersion) under one lock per game, so two clients that roll for
                   the same turn cannot both be accepted.
   - expectedTurns the exact expected number of rolls one player needs, from a Markov chain, checked against a
                   Monte Carlo simulation of 200,000 games.
   Checks in main: board validation, scripted games with FixedDice for every rule, refusals, ranking, the
   expected-turns numbers shown on the page, and real threads racing for the same turn. */
public class SnakeLadder {

    // ---------------------------------------------------------------- board

    record Jump(int from, int to) {
        boolean isLadder() { return to > from; }
        String kind() { return isLadder() ? "ladder" : "snake"; }
        @Override public String toString() { return kind() + " " + from + "->" + to; }
    }

    static final class Board {
        private final int size;
        private final Map<Integer, Jump> jumps;          // keyed by the cell you land on

        private Board(int size, Map<Integer, Jump> jumps) { this.size = size; this.jumps = Map.copyOf(jumps); }

        int size() { return size; }
        Optional<Jump> jumpAt(int cell) { return Optional.ofNullable(jumps.get(cell)); }
        Collection<Jump> jumps() { return jumps.values(); }

        static Builder builder() { return new Builder(); }

        /** Reads "size 100; ladder 4 14; snake 17 7" (or one entry per line). JSON from a file maps onto the
         *  same builder calls; the builder does the checking either way. */
        static Builder parse(String text) {
            Builder b = new Builder();
            for (String raw : text.split("[;\\n]")) {
                String line = raw.trim();
                if (line.isEmpty()) continue;
                String[] w = line.split("\\s+");
                try {
                    if (w[0].equals("size") && w.length == 2) b.size(Integer.parseInt(w[1]));
                    else if (w[0].equals("snake") && w.length == 3) b.snake(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
                    else if (w[0].equals("ladder") && w.length == 3) b.ladder(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
                    else b.problems.add("cannot read \"" + line + "\"");
                } catch (NumberFormatException e) {
                    b.problems.add("cannot read \"" + line + "\": not a number");
                }
            }
            return b;
        }
    }

    static final class Builder {
        private int size = 100;
        private final List<Jump> list = new ArrayList<>();
        private final List<String> problems = new ArrayList<>();

        Builder size(int n) { size = n; return this; }
        Builder snake(int head, int tail) {
            if (tail >= head) problems.add("snake " + head + "->" + tail + " must go down");
            list.add(new Jump(head, tail));
            return this;
        }
        Builder ladder(int foot, int top) {
            if (top <= foot) problems.add("ladder " + foot + "->" + top + " must go up");
            list.add(new Jump(foot, top));
            return this;
        }

        /** Every problem with the configuration, in a stable order. Empty means the board is valid. */
        List<String> problems() {
            List<String> out = new ArrayList<>(problems);
            if (size < 10) out.add("size " + size + " is too small: at least 10 cells");
            Map<Integer, Jump> byFrom = new HashMap<>();
            for (Jump j : list) {
                for (int end : new int[] {j.from(), j.to()})
                    if (end < 2 || end > size - 1)
                        out.add(j + ": " + end + " is not allowed (both ends must be on cells 2 to " + (size - 1) + ")");
                Jump before = byFrom.putIfAbsent(j.from(), j);
                if (before != null) out.add("cell " + j.from() + " has two jumps: " + before + " and " + j);
            }
            for (Jump j : list) {
                Jump next = byFrom.get(j.to());
                if (next != null && next != j) out.add(j + " ends where " + next + " starts: chains are not allowed");
            }
            return out;
        }

        Board build() {
            List<String> p = problems();
            if (!p.isEmpty()) throw new IllegalArgumentException(String.join("; ", p));
            Map<Integer, Jump> m = new HashMap<>();
            for (Jump j : list) m.put(j.from(), j);
            return new Board(size, m);
        }
    }

    /** The sample board used on page 41 (and in its widgets). */
    static final String SAMPLE = "size 100; ladder 4 14; ladder 9 31; ladder 21 42; ladder 28 84; ladder 51 67; ladder 71 91; "
        + "ladder 80 99; snake 17 7; snake 54 34; snake 62 19; snake 87 24; snake 93 73; snake 95 75; snake 98 79";

    // ---------------------------------------------------------------- dice and rules

    interface Dice {
        int roll();
        int max();                                       // the "6": a roll that may give another turn
    }

    static final class RandomDice implements Dice {
        private final int count;
        private final Random rnd;
        RandomDice(int count, Random rnd) { this.count = count; this.rnd = rnd; }
        public int roll() { int s = 0; for (int i = 0; i < count; i++) s += 1 + rnd.nextInt(6); return s; }
        public int max() { return 6 * count; }
    }

    /** Replays a fixed list of rolls, then starts again: a loaded die for tests. */
    static final class FixedDice implements Dice {
        private final int[] rolls;
        private int next;
        FixedDice(int... rolls) {
            if (rolls.length == 0) throw new IllegalArgumentException("no rolls");
            for (int r : rolls) if (r < 1 || r > 6) throw new IllegalArgumentException("a die shows 1 to 6, not " + r);
            this.rolls = rolls.clone();
        }
        public int roll() { int r = rolls[next]; next = (next + 1) % rolls.length; return r; }
        public int max() { return 6; }
    }

    enum EndRule {
        EXACT { int land(int pos, int roll, int size) { return pos + roll > size ? pos : pos + roll; } },
        BOUNCE { int land(int pos, int roll, int size) { int t = pos + roll; return t > size ? Math.max(0, 2 * size - t) : t; } },
        OVERSHOOT_WINS { int land(int pos, int roll, int size) { return Math.min(size, pos + roll); } };

        /** Where a token on `pos` lands after `roll`, before any snake or ladder. */
        abstract int land(int pos, int roll, int size);
    }

    record Rules(EndRule end, boolean sixAgain, int sixLimit, boolean playToLast) {
        static Rules classic() { return new Rules(EndRule.EXACT, false, 0, false); }
        Rules with(EndRule e) { return new Rules(e, sixAgain, sixLimit, playToLast); }
    }

    // ---------------------------------------------------------------- game

    record Player(String name) { @Override public String toString() { return name; } }

    /** What one roll did. landed = after the dice, to = after any jump. */
    record Move(Player player, int roll, int from, int landed, Jump jump, int to, boolean extraTurn, boolean forfeited, boolean won) {
        String text() {
            if (forfeited) return player + " rolled " + roll + ": third 6 in a row, turn lost";
            String s = player + " rolled " + roll + ": " + from + " -> " + landed;
            if (landed == from) s = player + " rolled " + roll + ": stays on " + from + " (past the end)";
            if (jump != null) s += (jump.isLadder() ? ", ladder up to " : ", snake down to ") + to;
            if (won) s += ", wins";
            else if (extraTurn) s += ", rolls again";
            return s;
        }
    }

    record TurnResult(boolean ok, String reason, Move move) {
        static TurnResult no(String why) { return new TurnResult(false, why, null); }
        static TurnResult yes(Move m) { return new TurnResult(true, m.text(), m); }
    }

    enum Status { NOT_STARTED, IN_PROGRESS, FINISHED }

    static final class Game {
        private final Board board;
        private final Dice dice;
        private final Rules rules;
        private final Deque<Player> queue = new ArrayDeque<>();   // front = the player to roll
        private final Map<Player, Integer> pos = new LinkedHashMap<>();
        private final List<Player> ranking = new ArrayList<>();
        private final List<Move> history = new ArrayList<>();
        private Status status = Status.NOT_STARTED;
        private int sixesInRow;

        Game(Board board, Dice dice, Rules rules) { this.board = board; this.dice = dice; this.rules = rules; }

        String join(Player p) {
            if (status != Status.NOT_STARTED) return "refused: players join before the start";
            if (pos.containsKey(p)) return "refused: " + p + " has already joined";
            pos.put(p, 0);
            queue.addLast(p);
            return "ok";
        }

        String start() {
            if (status != Status.NOT_STARTED) return "refused: the game is " + status;
            if (pos.size() < 2) return "refused: needs at least 2 players, has " + pos.size();
            status = Status.IN_PROGRESS;
            return "ok";
        }

        TurnResult roll(Player p) {
            if (status == Status.NOT_STARTED) return TurnResult.no("the game has not started");
            if (status == Status.FINISHED) return TurnResult.no("the game is over: " + ranking.get(0) + " won");
            if (!p.equals(queue.peekFirst())) return TurnResult.no("not your turn: " + queue.peekFirst() + " rolls next");

            int r = dice.roll(), from = pos.get(p);
            boolean six = r == dice.max();
            sixesInRow = six ? sixesInRow + 1 : 0;
            if (rules.sixAgain() && rules.sixLimit() > 0 && sixesInRow >= rules.sixLimit()) {
                sixesInRow = 0;
                queue.addLast(queue.pollFirst());
                return record(new Move(p, r, from, from, null, from, false, true, false));
            }
            int landed = rules.end().land(from, r, board.size());
            Jump j = board.jumpAt(landed).orElse(null);
            int to = j == null ? landed : j.to();
            pos.put(p, to);
            boolean won = to == board.size();
            boolean again = !won && rules.sixAgain() && six;
            if (won) finish(p);
            else if (!again) { sixesInRow = 0; queue.addLast(queue.pollFirst()); }
            return record(new Move(p, r, from, landed, j, to, again, false, won));
        }

        private void finish(Player p) {
            ranking.add(p);
            queue.pollFirst();
            sixesInRow = 0;
            if (!rules.playToLast() || queue.size() < 2) {
                if (rules.playToLast() && queue.size() == 1) ranking.add(queue.pollFirst());
                status = Status.FINISHED;
            }
        }

        private TurnResult record(Move m) { history.add(m); return TurnResult.yes(m); }

        Status status() { return status; }
        int position(Player p) { return pos.get(p); }
        Player current() { return queue.peekFirst(); }
        List<Player> ranking() { return List.copyOf(ranking); }
        List<Move> history() { return List.copyOf(history); }
    }

    // ---------------------------------------------------------------- online play

    static final class GameSession {
        private final Game game;
        private long version;                            // accepted rolls so far

        GameSession(Game game) { this.game = game; }

        /** The whole check-then-act under one lock: the version check, the turn check, the roll. */
        synchronized TurnResult roll(Player p, long seenVersion) {
            if (seenVersion != version) return TurnResult.no("stale: the game is at turn " + version + ", you saw " + seenVersion);
            TurnResult r = game.roll(p);
            if (r.ok()) version++;
            return r;
        }
        synchronized long version() { return version; }
        synchronized Player current() { return game.current(); }
    }

    // ---------------------------------------------------------------- expected game length

    /** Exact expected number of rolls for ONE player to finish (one die, no extra turns), from the Markov chain
     *  E[c] = 1 + (1/6) * sum over r of E[next(c, r)], E[size] = 0. Solved by repeating the formula
     *  (Gauss-Seidel) until nothing changes. */
    static double expectedTurns(Board b, EndRule end) {
        int n = b.size();
        double[] e = new double[n + 1];
        for (int it = 0; it < 1_000_000; it++) {
            double diff = 0;
            for (int c = n - 1; c >= 0; c--) {
                if (b.jumpAt(c).isPresent()) continue;   // a token never rests on a jump's start
                double s = 0;
                for (int r = 1; r <= 6; r++) {
                    int l = end.land(c, r, n);
                    s += e[b.jumpAt(l).map(Jump::to).orElse(l)];
                }
                double v = 1 + s / 6;
                diff = Math.max(diff, Math.abs(v - e[c]));
                e[c] = v;
            }
            if (diff < 1e-12) break;
        }
        return e[0];
    }

    /** Rolls one player needs to finish, by playing the game: a Monte Carlo sample. */
    static int playAlone(Board b, Rules rules, Dice dice) {
        Player solo = new Player("solo"), other = new Player("other");
        Game g = new Game(b, dice, rules);
        g.join(solo); g.join(other); g.start();
        int rolls = 0;
        while (g.status() != Status.FINISHED) {
            if (g.current().equals(other)) { g.queue.addLast(g.queue.pollFirst()); continue; }   // skip the second seat
            g.roll(solo);
            rolls++;
        }
        return rolls;
    }

    // ---------------------------------------------------------------- checks

    static Player A = new Player("Asha"), B = new Player("Ben"), C = new Player("Chen");

    static Game game(Board b, Rules rules, int... rolls) {
        Game g = new Game(b, new FixedDice(rolls), rules);
        g.join(A); g.join(B);
        assert g.start().equals("ok");
        return g;
    }

    static void validation() {
        Board sample = Board.parse(SAMPLE).build();
        assert sample.size() == 100 && sample.jumps().size() == 14;
        assert sample.jumpAt(28).orElseThrow().equals(new Jump(28, 84));
        assert sample.jumpAt(87).orElseThrow().kind().equals("snake");
        assert sample.jumpAt(50).isEmpty();

        assert Board.parse("ladder 4 14; snake 14 7").problems()
            .equals(List.of("ladder 4->14 ends where snake 14->7 starts: chains are not allowed"));
        assert Board.parse("snake 10 30").problems().equals(List.of("snake 10->30 must go down"));
        assert Board.parse("ladder 30 10").problems().equals(List.of("ladder 30->10 must go up"));
        assert Board.parse("snake 17 7; ladder 17 40").problems()
            .equals(List.of("cell 17 has two jumps: snake 17->7 and ladder 17->40"));
        assert Board.parse("snake 100 5").problems()
            .equals(List.of("snake 100->5: 100 is not allowed (both ends must be on cells 2 to 99)"));
        assert Board.parse("ladder 1 38").problems()
            .equals(List.of("ladder 1->38: 1 is not allowed (both ends must be on cells 2 to 99)"));
        assert Board.parse("ladder 80 100").problems().size() == 1;
        assert Board.parse("size 36; ladder 3 20; snake 35 2").problems().equals(List.of());
        assert Board.parse("hop 3 4").problems().equals(List.of("cannot read \"hop 3 4\""));
        assert Board.parse("snake x 4").problems().equals(List.of("cannot read \"snake x 4\": not a number"));
        // all problems at once, not only the first
        assert Board.parse("snake 10 30; ladder 4 14; snake 14 7; ladder 1 5").problems().size() == 3;
        try { Board.parse("snake 10 30").build(); assert false; } catch (IllegalArgumentException expected) { }
        System.out.println("validation: sample board (7 ladders, 7 snakes) accepted; chain, wrong direction, two jumps on a cell, "
            + "first/last cell, unreadable lines refused with every problem listed: OK");
    }

    static void flows() {
        Board b = Board.parse(SAMPLE).build();

        // a ladder, a snake, a plain move, turn order
        Game g = game(b, Rules.classic(), 4, 3, 6, 5);
        assert g.roll(A).reason().equals("Asha rolled 4: 0 -> 4, ladder up to 14");
        assert g.roll(A).reason().equals("not your turn: Ben rolls next");
        assert g.roll(B).reason().equals("Ben rolled 3: 0 -> 3");
        assert g.roll(A).reason().equals("Asha rolled 6: 14 -> 20");
        assert g.roll(B).reason().equals("Ben rolled 5: 3 -> 8");
        assert g.position(A) == 20 && g.position(B) == 8 && g.history().size() == 4;

        // the snake on 17
        g = game(b, Rules.classic(), 6, 1, 6, 1, 5);
        g.roll(A); g.roll(B); g.roll(A); g.roll(B);
        assert g.roll(A).reason().equals("Asha rolled 5: 12 -> 17, snake down to 7");

        // refusals around the lifecycle
        Game n = new Game(b, new FixedDice(3), Rules.classic());
        assert n.roll(A).reason().equals("the game has not started");
        assert n.join(A).equals("ok") && n.join(A).equals("refused: Asha has already joined");
        assert n.start().equals("refused: needs at least 2 players, has 1");
        n.join(B); n.start();
        assert n.join(C).equals("refused: players join before the start");
        assert n.start().equals("refused: the game is IN_PROGRESS");

        // end rules, on a 20-cell board with no jumps; Asha on 18 rolls 5
        Board small = Board.builder().size(20).build();
        for (EndRule e : EndRule.values()) {
            Game s = game(small, Rules.classic().with(e), 6, 1, 6, 1, 6, 1, 5);   // A: 6, 12, 18; B: 1, 2, 3; A rolls 5
            for (int i = 0; i < 6; i++) s.roll(i % 2 == 0 ? A : B);
            TurnResult r = s.roll(A);
            switch (e) {
                case EXACT -> { assert r.reason().equals("Asha rolled 5: stays on 18 (past the end)"); assert s.status() == Status.IN_PROGRESS; }
                case BOUNCE -> { assert s.position(A) == 17 : s.position(A); assert s.status() == Status.IN_PROGRESS; }
                case OVERSHOOT_WINS -> { assert r.reason().equals("Asha rolled 5: 18 -> 20, wins"); assert s.status() == Status.FINISHED; }
            }
        }

        // bouncing back can land on a snake: 99 + 4 = 103 bounces to 97; 99 + 3 = 102 bounces to 98, a snake's head
        Game bo = game(b, Rules.classic().with(EndRule.BOUNCE), 4);
        bo.pos.put(A, 99);                                // the test puts Asha on 99
        assert bo.roll(A).reason().equals("Asha rolled 4: 99 -> 97");
        bo = game(b, Rules.classic().with(EndRule.BOUNCE), 3);
        bo.pos.put(A, 99);
        assert bo.roll(A).reason().equals("Asha rolled 3: 99 -> 98, snake down to 79");

        // a 6 gives another turn; the third 6 in a row loses the turn
        Rules sixes = new Rules(EndRule.EXACT, true, 3, false);
        Game x = game(b, sixes, 6, 6, 6, 2);
        assert x.roll(A).reason().equals("Asha rolled 6: 0 -> 6, rolls again");
        assert x.roll(B).reason().equals("not your turn: Asha rolls next");
        assert x.roll(A).reason().equals("Asha rolled 6: 6 -> 12, rolls again");
        assert x.roll(A).reason().equals("Asha rolled 6: third 6 in a row, turn lost");
        assert x.position(A) == 12 && x.current().equals(B);
        assert x.roll(B).reason().equals("Ben rolled 2: 0 -> 2");

        // winning, then every roll refused
        Game w2 = game(b, Rules.classic(), 3);
        w2.pos.put(A, 97);                                // the test puts Asha on 97
        assert w2.roll(A).reason().equals("Asha rolled 3: 97 -> 100, wins");
        assert w2.status() == Status.FINISHED && w2.ranking().equals(List.of(A));
        assert w2.roll(B).reason().equals("the game is over: Asha won");

        // play on for places: three players, the game ends when one is left
        Game r3 = new Game(small, new FixedDice(6, 6, 6), new Rules(EndRule.EXACT, false, 0, true));
        r3.join(A); r3.join(B); r3.join(C); r3.start();
        r3.pos.put(A, 14); r3.pos.put(B, 14); r3.pos.put(C, 2);
        assert r3.roll(A).move().won() && r3.status() == Status.IN_PROGRESS && r3.current().equals(B);
        assert r3.roll(B).move().won() && r3.status() == Status.FINISHED;
        assert r3.ranking().equals(List.of(A, B, C));

        // two dice: the "6" is a 12
        Dice two = new RandomDice(2, new Random(1));
        for (int i = 0; i < 1000; i++) { int r = two.roll(); assert r >= 2 && r <= 12; }
        assert two.max() == 12;

        // seeded dice make a whole game repeatable
        List<String> a = replay(b, 41), c = replay(b, 41);
        assert a.equals(c) && !a.equals(replay(b, 42));
        System.out.println("flows: ladders, snakes, turn order, not started / not your turn / game over refused, exact / bounce / "
            + "overshoot, extra turn on 6, third 6 forfeits, ranking for 3 players, two dice, seeded replay (" + a.size() + " rolls): OK");
    }

    static List<String> replay(Board b, long seed) {
        Game g = new Game(b, new RandomDice(1, new Random(seed)), Rules.classic());
        g.join(A); g.join(B); g.start();
        List<String> out = new ArrayList<>();
        while (g.status() != Status.FINISHED) out.add(g.roll(g.current()).reason());
        return out;
    }

    static void expected() {
        Board b = Board.parse(SAMPLE).build();
        Board empty = Board.builder().build();
        for (EndRule e : EndRule.values()) {
            double exact = expectedTurns(b, e);
            Random rnd = new Random(2026);
            int games = 200_000;
            long sum = 0;
            int[] counts = new int[2000];
            for (int i = 0; i < games; i++) {
                int t = playAlone(b, Rules.classic().with(e), new RandomDice(1, rnd));
                sum += t;
                counts[Math.min(t, counts.length - 1)]++;
            }
            double mean = (double) sum / games;
            int median = 0;
            for (int acc = 0; acc < games / 2; median++) acc += counts[median];
            assert Math.abs(mean - exact) / exact < 0.01 : e + " " + mean + " vs " + exact;
            System.out.printf("expected rolls for one player, %s: exact %.2f, simulated %.2f over %,d games, median %d%n",
                e, exact, mean, games, median - 1);
        }
        System.out.printf("for comparison, the same 100 cells with no snakes or ladders, EXACT: %.2f%n", expectedTurns(empty, EndRule.EXACT));
    }

    static void threads() throws Exception {
        Board big = Board.builder().size(100_000).build();
        Game g = new Game(big, new RandomDice(1, new Random(7)), Rules.classic());
        g.join(A); g.join(B); g.start();
        GameSession s = new GameSession(g);
        int turns = 400;
        for (int t = 0; t < turns; t++) {
            long v = s.version();
            Player me = s.current(), other = me.equals(A) ? B : A;
            CyclicBarrier go = new CyclicBarrier(3);
            AtomicInteger accepted = new AtomicInteger();
            Player[] who = {me, me, other};             // two clients of the player to move, and the other player
            Thread[] ts = new Thread[3];
            for (int i = 0; i < 3; i++) {
                Player p = who[i];
                ts[i] = new Thread(() -> {
                    try { go.await(); } catch (Exception e) { throw new RuntimeException(e); }
                    if (s.roll(p, v).ok()) accepted.incrementAndGet();
                });
                ts[i].start();
            }
            for (Thread th : ts) th.join();
            assert accepted.get() == 1 : "turn " + t + ": " + accepted.get() + " rolls accepted";
            assert s.version() == v + 1 && g.history().size() == t + 1;
        }
        System.out.println("threads: " + turns + " turns, 3 threads each (two clients of the player to move, and the other player): "
            + "exactly one roll accepted per turn: OK");
    }

    public static void main(String[] args) throws Exception {
        boolean ea = false;
        assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");
        validation();
        flows();
        expected();
        threads();
        System.out.println("SnakeLadder: OK");
    }
}
