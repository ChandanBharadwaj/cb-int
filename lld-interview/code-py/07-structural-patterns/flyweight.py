"""Flyweight: 10,000 trees share 3 TreeType objects instead of carrying 10,000 textures.

Mirrors code/07-structural-patterns/Flyweight.java and page 07 (Structural patterns).
What differs in Python:
- The flyweight factory is a dict, or functools.cache on a function that builds the type.
- __slots__ on the per-tree class removes the per-object __dict__, the other big saving when
  you keep many small objects.
- sys.intern(s) returns one shared copy of a string, like Java's String.intern().
- CPython keeps one object for each small int from -5 to 256. That is an implementation detail
  (other Pythons may differ), so code must compare numbers with ==, never with "is".
"""
from __future__ import annotations

import sys
from dataclasses import dataclass

TEXTURE_BYTES = 4 * 1024


class HeavyTree:
    def __init__(self, x: int, y: int, species: str, colour: str) -> None:
        self.x, self.y = x, y
        self.species, self.colour = species, colour
        self.texture = bytearray(TEXTURE_BYTES)  # loaded again for every tree


@dataclass(frozen=True)
class TreeType:
    species: str
    colour: str
    texture: bytes

    def draw(self, x: int, y: int) -> str:
        return f"{self.species}@{x},{y}"


class TreeTypes:
    def __init__(self) -> None:
        self._cache: dict[tuple[str, str], TreeType] = {}

    def of(self, species: str, colour: str) -> TreeType:
        key = (species, colour)
        if key not in self._cache:
            self._cache[key] = TreeType(species, colour, bytes(TEXTURE_BYTES))
        return self._cache[key]

    @property
    def created(self) -> int:
        return len(self._cache)


class Tree:
    __slots__ = ("x", "y", "type")  # no per-tree __dict__

    def __init__(self, x: int, y: int, type_: TreeType) -> None:
        self.x, self.y, self.type = x, y, type_

    def draw(self) -> str:
        return self.type.draw(self.x, self.y)


class Forest:
    def __init__(self, types: TreeTypes) -> None:
        self.trees: list[Tree] = []
        self._types = types

    def plant(self, x: int, y: int, species: str, colour: str) -> None:
        self.trees.append(Tree(x, y, self._types.of(species, colour)))


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    species = [("oak", "green"), ("pine", "dark green"), ("birch", "yellow")]
    n = 10_000

    heavy = [HeavyTree(i % 100, i // 100, *species[i % 3]) for i in range(n)]
    assert len({id(t.texture) for t in heavy}) == n  # 10,000 textures
    del heavy

    types_ = TreeTypes()
    woods = Forest(types_)
    for i in range(n):
        woods.plant(i % 100, i // 100, *species[i % 3])
    forest = woods.trees
    assert types_.created == 3
    assert len({id(t.type) for t in forest}) == 3
    assert forest[0].type is forest[3].type
    assert forest[4].draw() == "pine@4,0"
    assert not hasattr(forest[0], "__dict__")

    built = "".join(["ord", "er"])
    assert built == "order"
    assert sys.intern(built) is sys.intern("order")

    print(f"before: {n} trees, {n} textures")
    print(f"flyweight: {n} trees, {types_.created} TreeType objects")
    print("flyweight: OK")


if __name__ == "__main__":
    main()
