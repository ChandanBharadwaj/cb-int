"""Merkle hashing of a directory tree, in the style of Git objects.

Mirrors code/49-builds-dependencies/MerkleDir.java and page 49 #cas.
  blob hash = H("blob " + size + "\\0" + bytes)
  tree hash = H("tree " + size + "\\0" + sorted lines "kind hash name")
Equal content gives equal hashes anywhere; one changed file changes only the hashes on its
path to the root. (Git itself uses a binary tree format and SHA-1 or SHA-256.) Python
differences: a Dir is a dict sorted at hash time instead of a TreeMap; sizes are UTF-8 byte
counts, as in Git (Java's String.length() counts UTF-16 units; identical for this ASCII
test data).
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass, field


@dataclass(frozen=True)
class File:
    content: str


@dataclass
class Dir:
    kids: dict[str, File | Dir] = field(default_factory=dict)

    def put(self, name: str, node: File | Dir) -> Dir:
        self.kids[name] = node
        return self


def sha256(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def hash_node(n: File | Dir, path: str, out: dict[str, str]) -> str:
    """Hashes every node; fills path -> hash for each file and folder."""
    if isinstance(n, File):
        data = n.content.encode()
        h = sha256(b"blob %d\0" % len(data) + data)
    else:
        listing = "".join(
            f"{'tree' if isinstance(kid, Dir) else 'blob'} {hash_node(kid, f'{path}/{name}', out)} {name}\n"
            for name, kid in sorted(n.kids.items())              # sorted by name: canonical order
        ).encode()
        h = sha256(b"tree %d\0" % len(listing) + listing)
    out[path] = h
    return h


def project(user: str) -> Dir:
    return (Dir()
            .put("pom.xml", File("<project>spring-boot</project>"))
            .put("src", Dir()
                 .put("main", Dir().put("App.java", File("class App {}")).put("User.java", File(user)))
                 .put("test", Dir().put("UserTest.java", File("class UserTest {}")))))


def changed(a: dict[str, str], b: dict[str, str]) -> set[str]:
    return {p for p in b if b[p] != a.get(p)}


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    v1: dict[str, str] = {}
    v2: dict[str, str] = {}
    again: dict[str, str] = {}
    r1 = hash_node(project("record User(long id) {}"), "", v1)
    r2 = hash_node(project("record User(long id, String name) {}"), "", v2)
    r3 = hash_node(project("record User(long id) {}"), "", again)
    assert r1 == r3 and r1 != r2                                  # deterministic, content-sensitive
    # One edited file changes exactly the hashes on its path: the file, main, src and the root.
    assert changed(v1, v2) == {"/src/main/User.java", "/src/main", "/src", ""}

    # Insertion order does not matter: entries are sorted before hashing.
    a = Dir().put("b.txt", File("B")).put("a.txt", File("A"))
    b = Dir().put("a.txt", File("A")).put("b.txt", File("B"))
    assert hash_node(a, "", {}) == hash_node(b, "", {})

    # A rename keeps the blob hash (same bytes) but changes the folder that lists the name.
    ren: dict[str, str] = {}
    orig: dict[str, str] = {}
    hash_node(Dir().put("c.txt", File("B")).put("a.txt", File("A")), "", ren)
    hash_node(a, "", orig)
    assert ren["/c.txt"] == orig["/b.txt"] and ren[""] != orig[""]

    # Identical files share one blob: a content-addressed store keeps it once.
    dup: dict[str, str] = {}
    hash_node(Dir().put("x", File("same")).put("y", File("same")), "", dup)
    assert len({dup["/x"], dup["/y"]}) == 1

    # Git's blob format: "blob 0\0" for an empty file, here with SHA-256 instead of Git's default SHA-1.
    assert hash_node(File(""), "", {}) == sha256(b"blob 0\0")
    print("MerkleDir: OK (path-only changes, canonical order, renames, deduplication)")
