# 1. The server never gets the film

## The question

Somebody has to choose the moves and say when they were filmed. A phone cannot do that for itself, because its owner may be the one who cheats. How much does a server have to know for it?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Live video between the two phones | Nothing to store | Both people need time at the same moment. The film is gone afterwards, or one of them records it, and then it proves nothing |
| The film goes to a server, which checks it | The check can use strong machines | Films of homes on our server. Storage, traffic and computing time cost money. People have to trust us with everything |
| Only fingerprints go to the server | Almost no traffic: under 2 kB a request. Nothing private to lose. Everybody can check the signature | The check has to run on phones |

## Decided

Only fingerprints. The check takes a few seconds in a worker, on the device of the person who wants to know.

The private part of the request, what to film and who asks, is behind the `#` of the link. The server gets a fingerprint of it, so that a film cannot be used for another request.
