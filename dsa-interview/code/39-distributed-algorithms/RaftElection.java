import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Random;

/**
 * Raft leader election, simulated on one thread: a virtual clock in milliseconds,
 * a seeded random generator for election timeouts, and a queue of messages in flight.
 * Logs are reduced to (last term, last index), which is all the vote rule needs.
 */
public class RaftElection {
    enum Role { FOLLOWER, CANDIDATE, LEADER }
    static final int HEARTBEAT = 50, TIMEOUT_MIN = 150, TIMEOUT_MAX = 300, DELAY = 10;

    final class Node {
        final int id;
        Role role = Role.FOLLOWER;
        int term, votes, lastLogTerm, lastLogIndex;
        Integer votedFor;
        boolean up = true;
        long deadline;
        Node(int id) { this.id = id; resetTimer(); }
        void resetTimer() { deadline = now + TIMEOUT_MIN + rnd.nextInt(TIMEOUT_MAX - TIMEOUT_MIN); }
    }
    record Msg(long at, int from, int to, String type, int term, boolean granted, int lastTerm, int lastIndex) {}

    final Random rnd;
    final Node[] nodes;
    final int[] group;                                       // different groups cannot talk: a network split
    final PriorityQueue<Msg> inFlight = new PriorityQueue<>(Comparator.comparingLong(Msg::at).thenComparingInt(Msg::to));
    final Map<Integer, Integer> leaderOfTerm = new HashMap<>();
    long now;

    RaftElection(int n, long seed) {
        rnd = new Random(seed);
        nodes = new Node[n];
        group = new int[n];
        for (int i = 0; i < n; i++) nodes[i] = new Node(i);
    }

    void send(Node from, int to, String type, boolean granted) {
        inFlight.add(new Msg(now + DELAY, from.id, to, type, from.term, granted, from.lastLogTerm, from.lastLogIndex));
    }

    void run(long ms) {
        for (long end = now + ms; now < end; ) {
            now++;
            while (!inFlight.isEmpty() && inFlight.peek().at() <= now) deliver(inFlight.poll());
            for (Node n : nodes) {
                if (!n.up) continue;
                if (n.role == Role.LEADER) {
                    if (now % HEARTBEAT == 0) for (Node p : nodes) if (p != n) send(n, p.id, "APPEND", false);
                } else if (now >= n.deadline) {
                    startElection(n);
                }
            }
        }
    }

    void startElection(Node n) {
        n.role = Role.CANDIDATE;
        n.term++;                       // a new term
        n.votedFor = n.id;              // vote for yourself
        n.votes = 1;
        n.resetTimer();                 // a new random timeout, in case this election splits
        for (Node p : nodes) if (p != n) send(n, p.id, "VOTE?", false);
    }

    void deliver(Msg m) {
        Node n = nodes[m.to()];
        if (!n.up || group[m.from()] != group[m.to()]) return;   // lost: stopped node or split network
        if (m.term() > n.term) { n.term = m.term(); n.role = Role.FOLLOWER; n.votedFor = null; }
        switch (m.type()) {
            case "VOTE?" -> {
                boolean upToDate = m.lastTerm() > n.lastLogTerm
                        || (m.lastTerm() == n.lastLogTerm && m.lastIndex() >= n.lastLogIndex);
                boolean grant = m.term() == n.term && (n.votedFor == null || n.votedFor == m.from()) && upToDate;
                if (grant) { n.votedFor = m.from(); n.resetTimer(); }
                send(n, m.from(), "VOTE", grant);
            }
            case "VOTE" -> {
                if (n.role == Role.CANDIDATE && m.term() == n.term && m.granted() && ++n.votes > nodes.length / 2)
                    becomeLeader(n);
            }
            case "APPEND" -> {
                if (m.term() == n.term) { n.role = Role.FOLLOWER; n.resetTimer(); }   // a live leader
            }
            default -> throw new IllegalStateException(m.type());
        }
    }

    void becomeLeader(Node n) {
        n.role = Role.LEADER;
        Integer before = leaderOfTerm.putIfAbsent(n.term, n.id);
        if (before != null && before != n.id) throw new AssertionError("two leaders in term " + n.term);
        for (Node p : nodes) if (p != n) send(n, p.id, "APPEND", false);
    }

    List<Node> leaders() {
        List<Node> out = new ArrayList<>();
        for (Node n : nodes) if (n.up && n.role == Role.LEADER) out.add(n);
        return out;
    }

    public static void main(String[] args) {
        boolean ea = false; assert ea = true;   // fail loudly if asserts are off
        if (!ea) throw new AssertionError("run with java -ea");

        for (long seed = 1; seed <= 30; seed++) {            // leaderOfTerm throws if two leaders share a term
            RaftElection sim = new RaftElection(5, seed);
            sim.run(2000);
            assert sim.leaders().size() == 1 : "seed " + seed + ": one leader after 2 s";
            Node old = sim.leaders().get(0);

            old.up = false;                                   // the leader crashes
            sim.run(2000);
            assert sim.leaders().size() == 1 && sim.leaders().get(0) != old : "a new leader replaces it";
            assert sim.leaders().get(0).term > old.term : "with a higher term";
            old.up = true; old.resetTimer();
            sim.run(1000);
            assert sim.leaders().size() == 1 && old.role == Role.FOLLOWER : "the old leader rejoins as a follower";

            Node lead = sim.leaders().get(0);                 // split: the leader and one other node alone
            int buddy = (lead.id + 1) % 5, termBefore = lead.term;
            sim.group[lead.id] = 1; sim.group[buddy] = 1;
            sim.run(2000);
            for (Node n : sim.nodes)
                if (sim.group[n.id] == 1) assert n.role != Role.LEADER || n.term == termBefore : "no new leader on the small side";
            Node major = null;
            for (Node n : sim.leaders()) if (sim.group[n.id] == 0) major = n;
            assert major != null && major.term > termBefore : "the side with 3 of 5 elects a leader";
            sim.group[lead.id] = 0; sim.group[buddy] = 0;    // heal
            sim.run(2000);
            assert sim.leaders().size() == 1 : "after healing, one leader again";
        }

        // The vote rule: a node whose log is behind can never win.
        for (long seed = 1; seed <= 20; seed++) {
            RaftElection sim = new RaftElection(5, seed);
            for (int i = 1; i < 5; i++) { sim.nodes[i].lastLogTerm = 1; sim.nodes[i].lastLogIndex = 5; }
            sim.nodes[0].deadline = 1;                         // node 0 times out first, every time it can
            sim.run(3000);
            assert sim.leaders().size() == 1 && sim.leaders().get(0).id != 0 : "seed " + seed;
        }
        System.out.println("RaftElection: all checks passed");
    }
}
