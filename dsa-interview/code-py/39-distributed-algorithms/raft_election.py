"""Raft leader election, simulated on one thread with a virtual clock and seeded timeouts.

Mirrors code/39-distributed-algorithms/RaftElection.java and page 39 #raft.
Messages in flight sit in a heapq ordered by (delivery time, receiver, sequence number); logs
are reduced to (last term, last index), which is all the vote rule needs. Python differences:
random.Random draws different timeouts from java.util.Random, so the elections play out
differently per seed, but the checks are the same safety and liveness properties (at most one
leader per term, a crash or a minority split never leaves the majority leaderless).
"""
from __future__ import annotations

import heapq
import itertools
import random
from dataclasses import dataclass
from enum import Enum, auto

HEARTBEAT, TIMEOUT_MIN, TIMEOUT_MAX, DELAY = 50, 150, 300, 10


class Role(Enum):
    FOLLOWER = auto()
    CANDIDATE = auto()
    LEADER = auto()


@dataclass(frozen=True)
class Msg:
    at: int
    frm: int
    to: int
    type: str
    term: int
    granted: bool
    last_term: int
    last_index: int


class Node:
    def __init__(self, sim: RaftElection, id: int) -> None:
        self.sim, self.id = sim, id
        self.role = Role.FOLLOWER
        self.term = self.votes = self.last_log_term = self.last_log_index = 0
        self.voted_for: int | None = None
        self.up = True
        self.deadline = 0
        self.reset_timer()

    def reset_timer(self) -> None:
        self.deadline = self.sim.now + TIMEOUT_MIN + self.sim.rnd.randrange(TIMEOUT_MAX - TIMEOUT_MIN)


class RaftElection:
    def __init__(self, n: int, seed: int) -> None:
        self.rnd = random.Random(seed)
        self.now = 0
        self.group = [0] * n                    # different groups cannot talk: a network split
        self.in_flight: list[tuple[int, int, int, Msg]] = []
        self._seq = itertools.count()
        self.leader_of_term: dict[int, int] = {}
        self.nodes = [Node(self, i) for i in range(n)]

    def send(self, frm: Node, to: int, type: str, granted: bool) -> None:
        m = Msg(self.now + DELAY, frm.id, to, type, frm.term, granted, frm.last_log_term, frm.last_log_index)
        heapq.heappush(self.in_flight, (m.at, m.to, next(self._seq), m))

    def run(self, ms: int) -> None:
        end = self.now + ms
        while self.now < end:
            self.now += 1
            while self.in_flight and self.in_flight[0][0] <= self.now:
                self.deliver(heapq.heappop(self.in_flight)[3])
            for n in self.nodes:
                if not n.up:
                    continue
                if n.role is Role.LEADER:
                    if self.now % HEARTBEAT == 0:
                        for p in self.nodes:
                            if p is not n:
                                self.send(n, p.id, "APPEND", False)
                elif self.now >= n.deadline:
                    self.start_election(n)

    def start_election(self, n: Node) -> None:
        n.role = Role.CANDIDATE
        n.term += 1                     # a new term
        n.voted_for = n.id              # vote for yourself
        n.votes = 1
        n.reset_timer()                 # a new random timeout, in case this election splits
        for p in self.nodes:
            if p is not n:
                self.send(n, p.id, "VOTE?", False)

    def deliver(self, m: Msg) -> None:
        n = self.nodes[m.to]
        if not n.up or self.group[m.frm] != self.group[m.to]:
            return                      # lost: stopped node or split network
        if m.term > n.term:
            n.term, n.role, n.voted_for = m.term, Role.FOLLOWER, None
        match m.type:
            case "VOTE?":
                up_to_date = (m.last_term > n.last_log_term
                              or (m.last_term == n.last_log_term and m.last_index >= n.last_log_index))
                grant = m.term == n.term and n.voted_for in (None, m.frm) and up_to_date
                if grant:
                    n.voted_for = m.frm
                    n.reset_timer()
                self.send(n, m.frm, "VOTE", grant)
            case "VOTE":
                if n.role is Role.CANDIDATE and m.term == n.term and m.granted:
                    n.votes += 1
                    if n.votes > len(self.nodes) // 2:
                        self.become_leader(n)
            case "APPEND":
                if m.term == n.term:    # a live leader
                    n.role = Role.FOLLOWER
                    n.reset_timer()
            case _:
                raise RuntimeError(m.type)

    def become_leader(self, n: Node) -> None:
        n.role = Role.LEADER
        before = self.leader_of_term.setdefault(n.term, n.id)
        if before != n.id:
            raise AssertionError(f"two leaders in term {n.term}")
        for p in self.nodes:
            if p is not n:
                self.send(n, p.id, "APPEND", False)

    def leaders(self) -> list[Node]:
        return [n for n in self.nodes if n.up and n.role is Role.LEADER]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    for seed in range(1, 31):                        # leader_of_term raises if two leaders share a term
        sim = RaftElection(5, seed)
        sim.run(2000)
        assert len(sim.leaders()) == 1, f"seed {seed}: one leader after 2 s"
        old = sim.leaders()[0]

        old.up = False                               # the leader crashes
        sim.run(2000)
        assert len(sim.leaders()) == 1 and sim.leaders()[0] is not old, "a new leader replaces it"
        assert sim.leaders()[0].term > old.term, "with a higher term"
        old.up = True
        old.reset_timer()
        sim.run(1000)
        assert len(sim.leaders()) == 1 and old.role is Role.FOLLOWER, "the old leader rejoins as a follower"

        lead = sim.leaders()[0]                      # split: the leader and one other node alone
        buddy, term_before = (lead.id + 1) % 5, lead.term
        sim.group[lead.id] = sim.group[buddy] = 1
        sim.run(2000)
        for n in sim.nodes:
            if sim.group[n.id] == 1:
                assert n.role is not Role.LEADER or n.term == term_before, "no new leader on the small side"
        major = next((n for n in sim.leaders() if sim.group[n.id] == 0), None)
        assert major is not None and major.term > term_before, "the side with 3 of 5 elects a leader"
        sim.group[lead.id] = sim.group[buddy] = 0    # heal
        sim.run(2000)
        assert len(sim.leaders()) == 1, "after healing, one leader again"

    # The vote rule: a node whose log is behind can never win.
    for seed in range(1, 21):
        sim = RaftElection(5, seed)
        for i in range(1, 5):
            sim.nodes[i].last_log_term, sim.nodes[i].last_log_index = 1, 5
        sim.nodes[0].deadline = 1                    # node 0 times out first, every time it can
        sim.run(3000)
        assert len(sim.leaders()) == 1 and sim.leaders()[0].id != 0, f"seed {seed}"
    print("RaftElection: OK (30 seeds: crash, rejoin, minority split, heal; a stale log never wins)")
