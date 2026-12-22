"""Design an in-memory file system.

Mirrors code/42-file-system/FileSystem.java and page 42 (Design an in-memory file system).
- Node        the composite: an abstract base with exactly two kinds, File (a leaf, holds text) and Directory
              (holds a dict name -> Node, listed in sorted order). What works the same for both lives on Node:
              name, parent, owner, mode, path(), size(), copy(). Adding children exists only on Directory (the
              "safe" composite); writing text into a directory is refused with EISDIR.
- Mode        simplified permission bits: rwx for the owner and rwx for everyone else ("rwxr-x"). No groups,
              no sticky bit, no ACLs. The user "root" passes every check.
- Err         error codes named after the POSIX ones, carried by FsError.
- Session     one user and a working directory. Paths are split on "/", empty parts and "." are skipped, ".."
              goes to the parent, and the root's parent is the root. Every directory passed through needs x.
- FileSystem  the root and ONE lock around every operation, reads included.
- size        computed by walking (Directory.size) and cached up the parent chain (Directory.cached_size);
              the checks prove they agree.
- find        a walk with a Spec (a specification you can combine with &, | and ~), DFS or BFS.
What differs in Python:
- The standard library has no read-write lock, so reads take the same threading.Lock as writes. Correct, but
  searches cannot run in parallel with each other. The GIL does not make "check, then change the tree" one step.
- Spec wraps a function and overloads &, | and ~, where Java uses Predicate.and/or/negate.
- describe() uses match with class patterns, where Java uses a switch over a sealed class.
- The thread tests run fewer rounds to keep the run short.
"""
from __future__ import annotations

import itertools
import re
import threading
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass
from enum import Enum
from typing import Callable, Optional


class Err(Enum):
    ENOENT = "no such file or directory"
    ENOTDIR = "not a directory"
    EISDIR = "is a directory"
    EEXIST = "already exists"
    ENOTEMPTY = "directory not empty"
    EACCES = "permission denied"
    EPERM = "only the owner may do this"
    EINVAL = "invalid argument"


class FsError(Exception):
    def __init__(self, err: Err, detail: str):
        super().__init__(f"{err.name}: {detail}: {err.value}")
        self.err = err


# ---------------------------------------------------------------- users and permission bits

@dataclass(frozen=True)
class User:
    name: str

    @property
    def is_root(self) -> bool:
        return self.name == "root"


@dataclass(frozen=True)
class Mode:
    """'rwxr-x': three letters for the owner, three for everyone else. A dash means 'not allowed'."""
    bits: str

    def __post_init__(self) -> None:
        if not re.fullmatch(r"[r-][w-][x-][r-][w-][x-]", self.bits):
            raise ValueError(f"mode like rwxr-x, not {self.bits}")

    def allows(self, u: User, owner: User, op: str) -> bool:
        if u.is_root:
            return True
        at = (0 if u == owner else 3) + "rwx".index(op)
        return self.bits[at] != "-"


# ---------------------------------------------------------------- the composite

class Node(ABC):
    _ids = itertools.count(1)

    def __init__(self, name: str, owner: User, mode: Mode):
        self.id = next(Node._ids)
        self.name = name
        self.parent: Optional[Directory] = None   # None only for the root
        self.owner = owner
        self.mode = mode

    @abstractmethod
    def size(self) -> int: ...

    @abstractmethod
    def copy(self, new_owner: User) -> Node: ...

    def path(self) -> str:
        if self.parent is None:
            return "/"
        up = self.parent.path()
        return ("" if up == "/" else up) + "/" + self.name

    def is_inside(self, d: Optional[Directory]) -> bool:
        x: Optional[Node] = self
        while x is not None:
            if x is d:
                return True
            x = x.parent
        return False


class File(Node):
    def __init__(self, name: str, owner: User, mode: Mode):
        super().__init__(name, owner, mode)
        self.text = ""

    def size(self) -> int:
        return len(self.text)   # one character = one byte in these ASCII examples

    def copy(self, new_owner: User) -> File:
        f = File(self.name, new_owner, self.mode)
        f.text = self.text
        return f


class Directory(Node):
    def __init__(self, name: str, owner: User, mode: Mode):
        super().__init__(name, owner, mode)
        self.children: dict[str, Node] = {}
        self.cached_size = 0

    def size(self) -> int:
        """Computed: walk the whole subtree. Always right; one visit per node below."""
        return sum(c.size() for c in self.children.values())

    def list(self) -> list[Node]:
        return [self.children[k] for k in sorted(self.children)]

    def attach(self, n: Node) -> None:
        self.children[n.name] = n
        n.parent = self
        grow(self, n.size())

    def detach(self, n: Node) -> None:
        del self.children[n.name]
        grow(self, -n.size())
        n.parent = None

    def copy(self, new_owner: User) -> Directory:
        d = Directory(self.name, new_owner, self.mode)
        for c in self.children.values():
            d.attach(c.copy(new_owner))
        return d


def grow(d: Optional[Directory], delta: int) -> None:
    """Cached: add delta to every directory from d up to the root."""
    while d is not None:
        d.cached_size += delta
        d = d.parent


# ---------------------------------------------------------------- search specifications

class Spec:
    """A test on a node that combines with & (and), | (or) and ~ (not)."""

    def __init__(self, fn: Callable[[Node], bool]):
        self.fn = fn

    def __call__(self, n: Node) -> bool:
        return self.fn(n)

    def __and__(self, o: Spec) -> Spec:
        return Spec(lambda n: self(n) and o(n))

    def __or__(self, o: Spec) -> Spec:
        return Spec(lambda n: self(n) or o(n))

    def __invert__(self) -> Spec:
        return Spec(lambda n: not self(n))


def is_file() -> Spec:
    return Spec(lambda n: isinstance(n, File))


def name(glob: str) -> Spec:   # * any run of characters, ? one character
    p = re.compile(glob.replace(".", r"\.").replace("*", ".*").replace("?", "."))
    return Spec(lambda n: p.fullmatch(n.name) is not None)


def extension(ext: str) -> Spec:
    return Spec(lambda n: isinstance(n, File) and n.name.endswith("." + ext))


def larger_than(size: int) -> Spec:
    return Spec(lambda n: isinstance(n, File) and n.size() > size)


ANY = Spec(lambda n: True)


def describe(n: Node) -> str:
    match n:
        case File():
            return f"file {n.name}, {n.size()} bytes"
        case Directory():
            return f"directory {n.name or '/'}, {len(n.children)} entries"
    raise TypeError(n)


class Order(Enum):
    DFS = "depth-first"
    BFS = "breadth-first"


# ---------------------------------------------------------------- the file system

ROOT = User("root")


class FileSystem:
    def __init__(self) -> None:
        self.root = Directory("", ROOT, Mode("rwxr-x"))
        self.lock = threading.Lock()

    def session(self, u: User) -> Session:
        return Session(self, u)


class Handle:
    """An open file: holds the File object itself, so it keeps working if the file is moved."""

    def __init__(self, fs: FileSystem, f: File):
        self.fs, self.file = fs, f

    def append(self, s: str) -> None:
        with self.fs.lock:
            self.file.text += s
            grow(self.file.parent, len(s))


def _parts(path: str) -> list[str]:
    return [p for p in path.split("/") if p not in ("", ".")]


class Session:
    """One user's view: who they are and where they are. One thread per session."""

    def __init__(self, fs: FileSystem, user: User):
        self.fs, self.user, self.cwd = fs, user, fs.root

    # ---------- path resolution

    def _start(self, path: str) -> Directory:
        if path == "":
            raise FsError(Err.ENOENT, "(empty path)")
        if path.startswith("/"):
            return self.fs.root
        if not self.cwd.is_inside(self.fs.root):
            raise FsError(Err.ENOENT, "the working directory was removed")
        return self.cwd

    def _need(self, n: Node, op: str) -> None:
        if not n.mode.allows(self.user, n.owner, op):
            raise FsError(Err.EACCES, f"{n.path()} needs {op} for {self.user.name}")

    def resolve(self, path: str) -> Node:
        """Split the path and walk it one part at a time. Every directory passed through needs x."""
        at: Node = self._start(path)
        for part in _parts(path):
            if not isinstance(at, Directory):
                raise FsError(Err.ENOTDIR, at.path())
            self._need(at, "x")
            if part == "..":
                at = at.parent if at.parent is not None else at   # the root's parent is the root
            else:
                nxt = at.children.get(part)
                if nxt is None:
                    raise FsError(Err.ENOENT, ("" if at.parent is None else at.path()) + "/" + part)
                at = nxt
        return at

    def _resolve_dir(self, path: str) -> Directory:
        n = self.resolve(path)
        if not isinstance(n, Directory):
            raise FsError(Err.ENOTDIR, n.path())
        return n

    def _place(self, path: str) -> tuple[Directory, str]:
        """The directory that should hold the last part, and the last part."""
        ps = _parts(path)
        if not ps:
            raise FsError(Err.EEXIST, "/")
        last = ps[-1]
        if last == "..":
            raise FsError(Err.EINVAL, "a new name cannot be ..")
        dir_path = ("/" if path.startswith("/") else "") + "/".join(ps[:-1])
        d = self._start(path) if dir_path == "" else self._resolve_dir(dir_path)
        self._need(d, "x")
        return d, last

    def _target(self, to: str, moving: Node) -> tuple[Directory, str]:
        """Inside `to` if it is an existing directory, else at `to` itself."""
        try:
            existing: Optional[Node] = self.resolve(to)
        except FsError as e:
            if e.err is not Err.ENOENT:
                raise
            existing = None
        if isinstance(existing, Directory) and existing is not moving:
            return existing, moving.name
        return self._place(to)

    # ---------- reading

    def read(self, path: str) -> str:
        with self.fs.lock:
            n = self.resolve(path)
            if not isinstance(n, File):
                raise FsError(Err.EISDIR, n.path())
            self._need(n, "r")
            return n.text

    def ls(self, path: str) -> list[str]:
        with self.fs.lock:
            n = self.resolve(path)
            if isinstance(n, File):
                return [n.name]
            self._need(n, "r")
            return [c.name + ("/" if isinstance(c, Directory) else "") for c in n.list()]

    def du(self, path: str) -> int:
        with self.fs.lock:
            return self.resolve(path).size()

    def pwd(self) -> str:
        return self.cwd.path()

    def cd(self, path: str) -> None:
        with self.fs.lock:
            d = self._resolve_dir(path)
            self._need(d, "x")
            self.cwd = d

    # ---------- creating and writing

    def mkdir(self, path: str) -> Directory:
        with self.fs.lock:
            d, nm = self._place(path)
            if nm in d.children:
                raise FsError(Err.EEXIST, d.children[nm].path())
            self._need(d, "w")
            new = Directory(nm, self.user, Mode("rwxr-x"))
            d.attach(new)
            return new

    def mkdirs(self, path: str) -> Directory:
        """mkdir -p: create every missing directory on the way; an existing directory is fine."""
        with self.fs.lock:
            at = self._start(path)
            for part in _parts(path):
                self._need(at, "x")
                if part == "..":
                    at = at.parent if at.parent is not None else at
                    continue
                nxt = at.children.get(part)
                if nxt is None:
                    self._need(at, "w")
                    nxt = Directory(part, self.user, Mode("rwxr-x"))
                    at.attach(nxt)
                if not isinstance(nxt, Directory):
                    raise FsError(Err.ENOTDIR, nxt.path())
                at = nxt
            return at

    def write(self, path: str, text: str) -> None:
        self._put(path, text, append=False)

    def append(self, path: str, text: str) -> None:
        self._put(path, text, append=True)

    def _put(self, path: str, text: str, append: bool) -> None:
        with self.fs.lock:
            d, nm = self._place(path)
            n = d if nm == "." else d.children.get(nm)
            if isinstance(n, Directory):
                raise FsError(Err.EISDIR, n.path())
            if n is None:
                self._need(d, "w")
                n = File(nm, self.user, Mode("rw-r--"))
                d.attach(n)
            else:
                self._need(n, "w")
            before = n.size()
            n.text = (n.text if append else "") + text
            grow(n.parent, n.size() - before)

    def open(self, path: str) -> Handle:
        with self.fs.lock:
            n = self.resolve(path)
            if not isinstance(n, File):
                raise FsError(Err.EISDIR, n.path())
            self._need(n, "w")
            return Handle(self.fs, n)

    def chmod(self, path: str, bits: str) -> None:
        with self.fs.lock:
            n = self.resolve(path)
            if not self.user.is_root and self.user != n.owner:
                raise FsError(Err.EPERM, n.path())
            n.mode = Mode(bits)

    # ---------- removing, moving, copying

    def rm(self, path: str, recursive: bool = False) -> None:
        """A non-empty directory needs recursive=True. All checks run before anything is removed."""
        with self.fs.lock:
            n = self.resolve(path)
            if n is self.fs.root:
                raise FsError(Err.EINVAL, "refusing to remove /")
            assert n.parent is not None
            self._need(n.parent, "w")
            if isinstance(n, Directory) and n.children:
                if not recursive:
                    raise FsError(Err.ENOTEMPTY, n.path())
                self._check_tree(n)
            n.parent.detach(n)

    def _check_tree(self, d: Directory) -> None:
        self._need(d, "w")
        self._need(d, "x")
        for c in d.list():
            if isinstance(c, Directory) and c.children:
                self._check_tree(c)

    def mv(self, frm: str, to: str) -> None:
        """Into an existing directory (same name), or to a new name. Never into its own subtree."""
        with self.fs.lock:
            n = self.resolve(frm)
            if n is self.fs.root:
                raise FsError(Err.EINVAL, "cannot move /")
            d, nm = self._target(to, n)
            if isinstance(n, Directory) and d.is_inside(n):
                raise FsError(Err.EINVAL, f"cannot move {n.path()} into itself, {d.path()}")
            there = d.children.get(nm)
            if there is n:
                return
            if there is not None:
                raise FsError(Err.EEXIST, there.path())
            assert n.parent is not None
            self._need(n.parent, "w")
            self._need(d, "w")
            n.parent.detach(n)
            n.name = nm
            d.attach(n)

    def cp(self, frm: str, to: str) -> None:
        """A deep copy. The new nodes belong to the user who copies."""
        with self.fs.lock:
            n = self.resolve(frm)
            d, nm = self._target(to, n)
            if isinstance(n, Directory) and d.is_inside(n):
                raise FsError(Err.EINVAL, f"cannot copy {n.path()} into itself, {d.path()}")
            if nm in d.children:
                raise FsError(Err.EEXIST, d.children[nm].path())
            self._check_readable(n)
            self._need(d, "w")
            c = n.copy(self.user)
            c.name = nm
            d.attach(c)

    def _check_readable(self, n: Node) -> None:
        self._need(n, "r")
        if isinstance(n, Directory):
            self._need(n, "x")
            for c in n.list():
                self._check_readable(c)

    # ---------- search

    def find(self, path: str, test: Callable[[Node], bool], order: Order) -> list[str]:
        """Depth-first (a stack) or breadth-first (a queue); unreadable directories are skipped."""
        with self.fs.lock:
            out: list[str] = []
            todo: deque[Node] = deque([self.resolve(path)])
            while todo:
                n = todo.pop() if order is Order.DFS else todo.popleft()
                if test(n):
                    out.append(n.path())
                if isinstance(n, Directory) and n.mode.allows(self.user, n.owner, "r") \
                        and n.mode.allows(self.user, n.owner, "x"):
                    kids = n.list()
                    todo.extend(reversed(kids) if order is Order.DFS else kids)
            return out


class OrderedLocks:
    """The per-directory alternative: lock two directories in id order, so opposite moves cannot deadlock."""

    def __init__(self) -> None:
        self._locks: dict[int, threading.Lock] = {}
        self._guard = threading.Lock()

    def _of(self, d: Directory) -> threading.Lock:
        with self._guard:
            return self._locks.setdefault(d.id, threading.Lock())

    def with_both(self, a: Directory, b: Directory, fn: Callable[[], None]) -> None:
        first, second = (a, b) if a.id <= b.id else (b, a)
        with self._of(first), self._of(second):
            fn()


# ================================================================ checks

def err(fn: Callable[[], object]) -> Err:
    try:
        fn()
    except FsError as e:
        return e.err
    raise AssertionError("expected a refusal")


def sizes_agree(fs: FileSystem) -> None:
    todo = [fs.root]
    while todo:
        d = todo.pop()
        assert d.size() == d.cached_size, (d.path(), d.size(), d.cached_size)
        todo.extend(c for c in d.children.values() if isinstance(c, Directory))


def sample(asha: User) -> FileSystem:
    fs = FileSystem()
    r = fs.session(ROOT)
    r.mkdir("/home")
    r.mkdir("/tmp")
    r.chmod("/tmp", "rwxrwx")
    r.chmod("/home", "rwxrwx")   # let asha make her own home directory, then close /home again
    a = fs.session(asha)
    a.mkdir("/home/asha")
    r.chmod("/home", "rwxr-x")
    a.mkdirs("/home/asha/docs")
    a.write("/home/asha/docs/cv.txt", "x" * 1200)
    a.write("/home/asha/docs/notes.txt", "x" * 300)
    a.mkdirs("/home/asha/photos")
    a.write("/home/asha/photos/cat.jpg", "x" * 4000)
    a.mkdir("/home/asha/private")
    a.write("/home/asha/private/diary.txt", "x" * 800)
    a.chmod("/home/asha/private", "rwx---")
    return fs


ASHA, BEN = User("asha"), User("ben")


def paths() -> None:
    fs = sample(ASHA)
    a = fs.session(ASHA)
    assert a.pwd() == "/"
    assert a.resolve("//home///asha/./docs/").path() == "/home/asha/docs"
    assert a.resolve("/home/asha/docs/../photos/cat.jpg").path() == "/home/asha/photos/cat.jpg"
    assert a.resolve("/..").path() == "/" and a.resolve("/../../home").path() == "/home"
    a.cd("/home/asha/docs")
    assert a.resolve("notes.txt").path() == "/home/asha/docs/notes.txt"
    assert a.resolve("../photos").path() == "/home/asha/photos"
    assert a.resolve(".").path() == "/home/asha/docs"
    assert err(lambda: a.resolve("nope.txt")) is Err.ENOENT
    assert err(lambda: a.resolve("cv.txt/x")) is Err.ENOTDIR
    assert err(lambda: a.resolve("cv.txt/..")) is Err.ENOTDIR
    assert err(lambda: a.resolve("")) is Err.ENOENT
    print('paths: absolute, relative, ".", "..", repeated slashes, the root\'s parent, ENOENT and ENOTDIR: OK')


def operations() -> None:
    fs = sample(ASHA)
    a = fs.session(ASHA)
    assert a.ls("/home/asha") == ["docs/", "photos/", "private/"]
    assert a.ls("/home/asha/docs") == ["cv.txt", "notes.txt"]
    a.mkdir("/home/asha/music")
    assert err(lambda: a.mkdir("/home/asha/music")) is Err.EEXIST
    assert err(lambda: a.mkdir("/home/asha/a/b")) is Err.ENOENT
    deep = a.mkdirs("/home/asha/a/b/c")
    assert deep.path() == "/home/asha/a/b/c" and a.mkdirs("/home/asha/a/b/c") is deep
    assert err(lambda: a.mkdirs("/home/asha/docs/cv.txt/x")) is Err.ENOTDIR
    assert err(lambda: a.mkdir("/")) is Err.EEXIST

    a.write("/home/asha/todo.txt", "milk")
    a.append("/home/asha/todo.txt", ", eggs")
    assert a.read("/home/asha/todo.txt") == "milk, eggs"
    a.write("/home/asha/todo.txt", "bread")
    assert a.read("/home/asha/todo.txt") == "bread"
    assert err(lambda: a.write("/home/asha/docs", "oops")) is Err.EISDIR
    assert err(lambda: a.read("/home/asha/docs")) is Err.EISDIR

    assert err(lambda: a.rm("/home/asha/a")) is Err.ENOTEMPTY
    a.rm("/home/asha/a", recursive=True)
    a.rm("/home/asha/music")
    assert err(lambda: fs.session(ROOT).rm("/", True)) is Err.EINVAL

    a.mkdirs("/home/asha/docs/old")
    a.mv("/home/asha/docs/notes.txt", "/home/asha/docs/notes-2025.txt")
    a.mv("/home/asha/docs/notes-2025.txt", "/home/asha/docs/old")
    assert len(a.read("/home/asha/docs/old/notes-2025.txt")) == 300
    assert err(lambda: a.mv("/home/asha/docs", "/home/asha/docs/old")) is Err.EINVAL
    assert err(lambda: a.mv("/home/asha/docs", "/home/asha/docs/old/docs2")) is Err.EINVAL
    a.mv("/home/asha/docs", "/home/asha/docs")
    a.write("/home/asha/docs/a.txt", "a")
    a.write("/home/asha/docs/b.txt", "b")
    assert err(lambda: a.mv("/home/asha/docs/a.txt", "/home/asha/docs/b.txt")) is Err.EEXIST

    a.cd("/home/asha/docs/old")
    a.mv("/home/asha/docs/old", "/home/asha/archive")
    assert a.pwd() == "/home/asha/archive" and len(a.read("notes-2025.txt")) == 300
    a.rm("/home/asha/archive", True)
    assert err(lambda: a.read("notes-2025.txt")) is Err.ENOENT   # the working directory is gone
    a.cd("/home/asha")

    a.cp("/home/asha/docs", "/home/asha/docs-backup")
    a.append("/home/asha/docs-backup/cv.txt", "!")
    assert len(a.read("/home/asha/docs/cv.txt")) == 1200 and len(a.read("/home/asha/docs-backup/cv.txt")) == 1201
    assert err(lambda: a.cp("/home/asha/docs", "/home/asha/docs/inner")) is Err.EINVAL
    assert describe(a.resolve("/home/asha/docs")) == "directory docs, 3 entries"
    sizes_agree(fs)
    print("operations: mkdir, mkdir -p, write, append, read, sorted ls, rm (-r), mv and rename, cp deep copy; "
          "EEXIST, ENOENT, ENOTDIR, EISDIR, ENOTEMPTY, EINVAL (move into own subtree) refused: OK")


def permissions() -> None:
    fs = sample(ASHA)
    a, b = fs.session(ASHA), fs.session(BEN)
    assert len(b.read("/home/asha/docs/cv.txt")) == 1200
    assert err(lambda: b.write("/home/asha/docs/cv.txt", "hacked")) is Err.EACCES
    assert err(lambda: b.read("/home/asha/private/diary.txt")) is Err.EACCES
    assert err(lambda: b.ls("/home/asha/private")) is Err.EACCES
    assert err(lambda: b.mkdir("/home/asha/docs/ben")) is Err.EACCES
    assert err(lambda: b.rm("/home/asha/docs/cv.txt")) is Err.EACCES
    assert err(lambda: b.chmod("/home/asha/docs", "rwxrwx")) is Err.EPERM
    b.mkdir("/tmp/ben")
    a.chmod("/home/asha/docs", "rwx--x")
    assert len(b.read("/home/asha/docs/cv.txt")) == 1200
    assert err(lambda: b.ls("/home/asha/docs")) is Err.EACCES
    assert b.find("/home/asha", is_file(), Order.DFS) == ["/home/asha/photos/cat.jpg"]
    print("permissions: x on every directory passed, r to list or read, w to change; owner and others; "
          "find skips unreadable directories: OK")


def sizes_and_find() -> None:
    fs = sample(ASHA)
    a = fs.session(ASHA)
    assert a.du("/home/asha/docs") == 1500 and a.du("/home/asha") == 6300 and fs.root.cached_size == 6300
    a.append("/home/asha/docs/notes.txt", "x" * 200)
    assert a.du("/home/asha") == 6500 and fs.root.cached_size == 6500
    sizes_agree(fs)
    dfs = a.find("/home/asha", ANY, Order.DFS)
    bfs = a.find("/home/asha", ANY, Order.BFS)
    h = "/home/asha"
    assert dfs == [h, h + "/docs", h + "/docs/cv.txt", h + "/docs/notes.txt", h + "/photos", h + "/photos/cat.jpg",
                   h + "/private", h + "/private/diary.txt"], dfs
    assert bfs == [h, h + "/docs", h + "/photos", h + "/private", h + "/docs/cv.txt", h + "/docs/notes.txt",
                   h + "/photos/cat.jpg", h + "/private/diary.txt"], bfs
    assert len(a.find("/", extension("txt"), Order.DFS)) == 3
    assert a.find("/", extension("txt") & larger_than(1000), Order.DFS) == [h + "/docs/cv.txt"]
    assert len(a.find("/", name("*.jpg") | name("diary.*"), Order.BFS)) == 2
    assert a.find("/", is_file() & ~extension("txt"), Order.DFS) == [h + "/photos/cat.jpg"]
    print(f"sizes: computed walk and cached counter agree after every change (/home/asha = {a.du(h)}); "
          "find: DFS and BFS orders, name, extension and size tests combined: OK")


def threads() -> None:
    failed: list[BaseException] = []
    threading.excepthook = lambda a: failed.append(a.exc_value)   # an assert inside a thread fails the run too
    u = ROOT   # permissions are checked above; these tests are about locking
    n = 8
    for _ in range(50):
        fs = FileSystem()
        go = threading.Barrier(n)
        made, exists = [], []

        def racer() -> None:
            s = fs.session(u)
            go.wait()
            try:
                s.mkdir("/race")
                made.append(1)
            except FsError as e:
                if e.err is Err.EEXIST:
                    exists.append(1)
            s.mkdirs("/deep/a/b/c")

        ts = [threading.Thread(target=racer) for _ in range(n)]
        for t in ts:
            t.start()
        for t in ts:
            t.join()
        assert len(made) == 1 and len(exists) == n - 1, (made, exists)
        assert fs.session(u).ls("/deep") == ["a/"]
    print("threads: 50 rounds of 8 threads doing mkdir /race at once: exactly one created, 7 EEXIST; "
          "mkdir -p by all: one chain: OK")

    fs = FileSystem()
    s = fs.session(u)
    s.mkdirs("/x/a")
    s.mkdirs("/y/b")
    s.mkdirs("/m/one/logs")
    s.mkdir("/m/two")
    s.write("/m/one/logs/app.log", "")
    h = s.open("/m/one/logs/app.log")
    moves, appends, writers = 500, 200, 4
    go = threading.Barrier(3 + writers + 1)
    reads = []

    def mover(pairs: tuple[tuple[str, str], tuple[str, str]]) -> None:
        ss = fs.session(u)
        go.wait()
        for i in range(moves):
            ss.mv(*pairs[i % 2])

    def writer() -> None:
        go.wait()
        for _ in range(appends):
            h.append("z")

    def reader() -> None:
        ss = fs.session(u)
        go.wait()
        for _ in range(100):
            found = ss.find("/", Spec(lambda nd: nd.name in ("a", "b")), Order.BFS)
            assert len(found) == 2, found
            reads.append(1)

    ts = [threading.Thread(target=mover, args=((("/x/a", "/y/a"), ("/y/a", "/x/a")),)),
          threading.Thread(target=mover, args=((("/y/b", "/x/b"), ("/x/b", "/y/b")),)),
          threading.Thread(target=mover, args=((("/m/one/logs", "/m/two"), ("/m/two/logs", "/m/one")),))]
    ts += [threading.Thread(target=writer) for _ in range(writers)] + [threading.Thread(target=reader)]
    for t in ts:
        t.start()
    for t in ts:
        t.join(60)
        assert not t.is_alive(), "a thread is stuck: deadlock?"
    assert s.ls("/x") == ["a/"] and s.ls("/y") == ["b/"]
    assert len(s.read("/m/one/logs/app.log")) == writers * appends
    assert len(reads) == 100
    sizes_agree(fs)
    print(f"threads: {moves} moves each way across /x and /y, {moves} moves of the log's directory, "
          f"{writers} x {appends} appends through a handle, 100 searches during it: no deadlock, nothing lost, "
          "sizes agree: OK")

    fs2 = FileSystem()
    s2 = fs2.session(u)
    dx, dy = s2.mkdir("/x"), s2.mkdir("/y")
    locks = OrderedLocks()
    count = [0]
    go2 = threading.Barrier(2)

    def bump() -> None:
        count[0] += 1

    def worker(a: Directory, b: Directory) -> None:
        go2.wait()
        for _ in range(5000):
            locks.with_both(a, b, bump)

    t1 = threading.Thread(target=worker, args=(dx, dy))
    t2 = threading.Thread(target=worker, args=(dy, dx))
    t1.start()
    t2.start()
    t1.join(30)
    t2.join(30)
    assert not t1.is_alive() and not t2.is_alive(), "deadlock"
    assert count[0] == 10000
    assert not failed, failed
    print("threads: per-directory locks taken in id order, 2 threads x 5000 opposite moves: no deadlock: OK")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")
    paths()
    operations()
    permissions()
    sizes_and_find()
    threads()
    print("file_system: OK")
