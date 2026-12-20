"""An incremental build engine two ways: make-style timestamps, and content hashes with an action cache.

Mirrors code/49-builds-dependencies/IncrementalBuild.java and page 49 #incremental and #cache.
make reruns a task when any input is newer than its output. The hash engine keys a task by the
hash of its name and its inputs' bytes; a key already in the action cache reuses the stored
output, and because outputs are hashed too, a rebuilt task that produces identical bytes stops
the change from spreading ("early cutoff"). Python differences: hashlib.sha256(...).hexdigest()
replaces MessageDigest + HexFormat; tasks are NamedTuples holding a plain function.
"""
from __future__ import annotations

import hashlib
import re
from collections.abc import Callable
from typing import NamedTuple


class Task(NamedTuple):
    name: str
    inputs: list[str]
    action: Callable[[list[str]], str]


def sha256(s: str) -> str:
    return hashlib.sha256(s.encode()).hexdigest()


class IncrementalBuild:
    def __init__(self) -> None:
        self.files: dict[str, str] = {}          # source path -> content
        self.mtime: dict[str, int] = {}          # source or output -> modification time
        self.outputs: dict[str, str] = {}        # task -> current output content
        self.action_cache: dict[str, str] = {}   # key -> output (shareable: a remote cache)
        self.tasks: list[Task] = []              # already in topological order
        self.clock = 0

    def write(self, path: str, content: str) -> None:
        self.files[path] = content
        self.touch(path)

    def touch(self, path: str) -> None:
        self.clock += 1
        self.mtime[path] = self.clock

    def read(self, name: str) -> str:
        return self.files[name] if name in self.files else self.outputs[name]

    def build_by_time(self) -> list[str]:
        """make: returns the names of the tasks that ran."""
        ran = []
        for t in self.tasks:
            out = self.mtime.get(t.name)
            if out is not None and not any(self.mtime.get(i, 0) > out for i in t.inputs):
                continue
            self.outputs[t.name] = t.action([self.read(i) for i in t.inputs])
            self.touch(t.name)                   # a new file, so a new time
            ran.append(t.name)
        return ran

    def build_by_hash(self) -> list[str]:
        """Content hashes with an action cache: returns the names of the tasks that ran."""
        ran = []
        for t in self.tasks:
            key = sha256(t.name + "".join(f"|{i}={sha256(self.read(i))}" for i in t.inputs))
            cached = self.action_cache.get(key)
            if cached is None:
                cached = self.action_cache[key] = t.action([self.read(i) for i in t.inputs])
                ran.append(t.name)
            self.outputs[t.name] = cached
        return ran


def compile_(srcs: list[str]) -> str:
    """A "compiler" that ignores // comments, so a comment edit gives identical output."""
    return "classes:" + "".join(re.sub(r"//[^\n]*", "", s).strip() + ";" for s in srcs)


def project() -> IncrementalBuild:
    b = IncrementalBuild()
    b.write("User.java", "record User(long id) {} // v1")
    b.write("Svc.java", "class Svc {}")
    b.write("Web.java", "class Web {}")
    b.tasks += [
        Task("compileCore", ["User.java", "Svc.java"], compile_),
        Task("jarCore", ["compileCore"], lambda i: "jar:" + i[0]),
        Task("testCore", ["compileCore"], lambda i: "tests passed for " + sha256(i[0])),
        Task("compileWeb", ["Web.java", "jarCore"], compile_),
        Task("bootJar", ["compileWeb", "jarCore"], lambda i: "boot:" + "+".join(i)),
    ]
    return b


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    everything = ["compileCore", "jarCore", "testCore", "compileWeb", "bootJar"]

    make, hsh = project(), project()
    assert make.build_by_time() == everything and hsh.build_by_hash() == everything   # first build: everything
    assert make.build_by_time() == [] and hsh.build_by_hash() == []                   # nothing changed

    # Comment-only edit: make reruns everything downstream; hashes rerun only the compile.
    make.write("User.java", "record User(long id) {} // v2")
    hsh.write("User.java", "record User(long id) {} // v2")
    assert make.build_by_time() == everything
    assert hsh.build_by_hash() == ["compileCore"]

    # Saving a file without changing it: make rebuilds, hashes do nothing.
    make.touch("Web.java")
    hsh.touch("Web.java")
    assert make.build_by_time() == ["compileWeb", "bootJar"]
    assert hsh.build_by_hash() == []

    # A real change runs the whole chain under both rules.
    make.write("Svc.java", "class Svc { int x; }")
    hsh.write("Svc.java", "class Svc { int x; }")
    assert make.build_by_time() == everything and hsh.build_by_hash() == everything
    after = hsh.outputs["bootJar"]

    # Reverting is a cache hit: the old keys are still in the action cache.
    hsh.write("Svc.java", "class Svc {}")
    assert hsh.build_by_hash() == [] and hsh.outputs["bootJar"] != after

    # A fresh checkout on CI with the shared cache runs nothing; make without outputs runs everything.
    ci = project()
    ci.action_cache.update(hsh.action_cache)
    assert ci.build_by_hash() == []
    assert project().build_by_time() == everything
    print("IncrementalBuild: OK (comment edit, touch, real change, revert, shared cache)")
