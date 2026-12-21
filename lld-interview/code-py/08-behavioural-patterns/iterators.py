"""Iterator: "the next order" from a paged API, without the caller knowing about pages.

Mirrors code/08-behavioural-patterns/Iterators.java and page 08 (Behavioural patterns).
What differs in Python:
- The iterator protocol is two methods: __iter__ returns an iterator, and __next__ returns
  the next item or raises StopIteration. A for loop calls them for you.
- A generator function (one with yield) writes the whole iterator as one loop; Python
  pauses it at each yield.
- Python lists are not fail-fast: removing items while looping silently skips some.
  Dicts and sets are: changing their size during a loop raises RuntimeError.
"""
from __future__ import annotations

from typing import Callable, Iterator


class OrdersApi:
    def __init__(self, total: int) -> None:
        self.total, self.calls = total, 0

    def page(self, p: int) -> list[int]:
        self.calls += 1
        return list(range(p * 3, min(self.total, p * 3 + 3)))


# ---------------- the protocol written out by hand ----------------
class OrderHistory:
    def __init__(self, fetch: Callable[[int], list[int]]) -> None:
        self._fetch = fetch

    def __iter__(self) -> Iterator[int]:
        return _HistoryIterator(self._fetch)             # a fresh cursor each time


class _HistoryIterator:
    def __init__(self, fetch: Callable[[int], list[int]]) -> None:
        self._fetch, self._page_no, self._page, self._i = fetch, 0, [], 0

    def __iter__(self) -> _HistoryIterator:
        return self

    def __next__(self) -> int:
        if self._i == len(self._page):
            self._page = self._fetch(self._page_no)
            self._page_no += 1
            self._i = 0
            if not self._page:
                raise StopIteration
        item = self._page[self._i]
        self._i += 1
        return item


# ---------------- the same with a generator ----------------
def order_history(fetch: Callable[[int], list[int]]) -> Iterator[int]:
    p = 0
    while page := fetch(p):
        yield from page                                  # pauses here between items
        p += 1


def main() -> None:
    if not __debug__:
        raise SystemExit("run without -O: the checks use assert")

    a1 = OrdersApi(7)
    assert list(OrderHistory(a1.page)) == [0, 1, 2, 3, 4, 5, 6] and a1.calls == 4

    a2 = OrdersApi(100)
    it = iter(OrderHistory(a2.page))
    assert [next(it) for _ in range(4)] == [0, 1, 2, 3] and a2.calls == 2

    a3 = OrdersApi(100)
    gen = order_history(a3.page)
    assert a3.calls == 0                                 # nothing runs until the first next()
    assert next(gen) == 0 and a3.calls == 1
    assert [next(gen) for _ in range(3)] == [1, 2, 3] and a3.calls == 2
    assert sum(order_history(OrdersApi(7).page)) == 21

    # lists are not fail-fast: removing while looping skips an item
    cart = ["tea", "mug", "mug", "pot"]
    for s in cart:
        if s == "mug":
            cart.remove(s)
    assert cart == ["tea", "mug", "pot"]                 # one "mug" survived

    # the safe way: build a new list
    cart = ["tea", "mug", "mug", "pot"]
    cart = [s for s in cart if s != "mug"]
    assert cart == ["tea", "pot"]

    # dicts are fail-fast
    stock = {"tea": 2, "mug": 0, "pot": 1}
    try:
        for k in stock:
            if stock[k] == 0:
                del stock[k]
        assert False
    except RuntimeError as e:
        assert "changed size during iteration" in str(e)
    stock = {"tea": 2, "mug": 0, "pot": 1}
    for k in list(stock):                                # loop over a copy of the keys
        if stock[k] == 0:
            del stock[k]
    assert stock == {"tea": 2, "pot": 1}

    print("4 items read, 2 page calls; a generator does no work until next()")
    print("list remove while looping skipped an item; dict raised RuntimeError")
    print("iterators: OK")


if __name__ == "__main__":
    main()
