# Python versions of the LLD designs

Every file here is an idiomatic Python version of one Java design in `../code/`. It has the same classes, the same flows and the same checks, written the way a Python developer would write them: `dataclasses`, `enum`, `abc`, `typing.Protocol`, `threading` and `queue`.

- **Python 3.11 or newer, standard library only.**
- **Each file stands alone.** No file imports another.
- **Naming.** `code/23-parking-lot/ParkingLot.java` becomes `code-py/23-parking-lot/parking_lot.py`.
- **Each file starts with a docstring.** It names the Java file and the page it mirrors, and says what differs in Python (for example, the GIL and what it does and does not protect).
- **Asserts must be on.** Each file refuses to run under `python3 -O`, the same way as the DSA files (see `../../dsa-interview/code-py/README.md`).

Run them all from the repository root:

```bash
ROOT=lld-interview ./dsa-interview/tools/verify_python.sh
```

| Page | Files |
|---|---|
| 00 What LLD is | `checkout_design.py` |
| 02 How an LLD round works | `parking_lot_demo.py` |
| 03 OOP essentials and the language toolkit | `oop_toolkit.py` |
| 04 Modelling a domain | `library_model.py` |
| 05 Design principles | `solid_checkout.py`, `more_principles.py` |
| 06 Creational patterns | `factories.py`, `abstract_factory.py`, `builders.py`, `singletons.py`, `prototypes.py`, `object_pool.py` |
| 07 Structural patterns | `adapters.py`, `decorators.py`, `proxies.py`, `self_invocation.py`, `composite.py`, `facade.py`, `flyweight.py`, `bridge.py` |
| 08 Behavioural patterns | `strategies.py`, `observers.py`, `state_pattern.py`, `commands.py`, `chain.py`, `template_method.py`, `iterators.py`, `mediator.py`, `memento.py`, `visitors.py` |
| 09 Modern code patterns and anti-patterns | `dependency_injection.py`, `repositories.py`, `specifications.py`, `null_objects.py`, `domain_events.py`, `layered_app.py`, `code_smells.py`, `anti_patterns.py` |
| 10 State and lifecycles | `order_lifecycle.py`, `order_states.py`, `payment_idempotency.py`, `seat_holds.py` |
| 11 Concurrency in LLD | `seat_booking.py`, `bank_transfer.py`, `counters.py`, `producer_consumer.py`, `parking_lot.py`, `optimistic_wallet.py` |
| 12 Contracts, errors, extensibility and testing | `wallet_contracts.py`, `notification_channels.py`, `wallet_tests.py` |
| 13 From classes to tables, APIs and services | `booking_schema.py`, `booking_api.py` |
| 20 Design a vending machine | `vending_machine.py` |
| 21 Design an ATM | `atm.py` |
| 22 Design an elevator system | `elevator_system.py` |
| 23 Design a parking lot | `parking_lot.py` |
| 24 Design a movie ticket booking system | `movie_booking.py` |
| 25 Design a hotel or meeting-room booking system | `room_booking.py` |
| 26 Design an LRU/LFU cache with expiry | `local_cache.py` |
| 27 Design a rate limiter library | `rate_limiter.py` |
| 28 Design a logging framework | `logging_framework.py` |
| 29 Design a pub-sub message broker | `pub_sub_broker.py` |
| 30 Design an in-memory key-value store | `kv_store.py` |
| 31 Design a task scheduler | `task_scheduler.py` |
| 32 Design a notification service | `notification_service.py` |
| 33 Design Splitwise (expense sharing) | `splitwise.py` |
| 34 Design a shopping cart and pricing engine | `cart_pricing.py` |
| 35 Design a digital wallet and payments | `digital_wallet.py` |
| 36 Design a food delivery order lifecycle | `food_delivery.py` |
| 37 Design ride matching (ride hailing) | `ride_matching.py` |
| 38 Design an online auction | `online_auction.py` |
| 39 Design a library management system | `library.py` |
| 40 Design tic-tac-toe, then chess | `chess.py` |
| 41 Design snake and ladder | `snake_ladder.py` |
| 42 Design an in-memory file system | `file_system.py` |
| 43 Design a text editor with undo/redo | `text_editor.py` |
| 44 Design a spreadsheet | `spreadsheet.py` |
