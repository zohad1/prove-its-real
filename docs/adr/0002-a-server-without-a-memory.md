# 2. A server without a memory

## The question

The server gives out six moves, one after the other. It has to know which ones it gave out before, and nobody may get a second try at one of them. Otherwise a cheat answers the same question again and again, until the server asks for a move that is in their old film.

## Compared

| Way | For | Against |
| --- | --- | --- |
| A database with a row for each film | Well known. An answer can be refused if it is the second one | One more service that can fail, be full, or cost money. Has to be cleaned up |
| Memory of the server | Simple | On Vercel several copies run at the same time, and they do not know of each other |
| The state travels with the phone, signed, and moves are computed | Nothing to store, nothing to clean up, works with any number of copies | The ticket grows to about 1 kB |

## Decided

The phone carries a signed ticket with all moves, times and fingerprints. The next move is computed from the number of the film, a secret, and how many moves came before. So asking twice is allowed, because the answer is the same. A test asks twenty times.

What remains: somebody can start many films and wait for one whose moves fit an old film. There are 4,704 possible orders, each try takes time, and the number of requests a minute is limited.

The signature is ECDSA with P-256, because all browsers can check it without a library.
