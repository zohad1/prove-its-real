# Architecture

```
packages/witness   everything that has to be right, without a browser: moves, following points,
                   the check, the seal, the PDF, and pretend phones for tests
apps/api           the server: gives out moves and signs, in about 100 lines
apps/web           the pages, the camera, and two workers
api/index.ts       the same server as one function on Vercel
lab                measures the check, and makes a key
```

```mermaid
sequenceDiagram
    participant A as Who asks
    participant F as Who films
    participant S as Server
    A->>F: link, with the request behind the #
    F->>S: fingerprint of the request
    S-->>F: ticket with move 1
    loop six times
        F->>F: films the move
        F->>S: ticket, fingerprint of the part
        S-->>F: ticket with the next move
    end
    F->>A: PDF with film, sensor values and ticket
    A->>S: public key, once
    A->>A: checks everything
```

## Parts worth knowing

- **`Eye`** ([eye.ts](../apps/web/src/lib/eye.ts)) is anything that films. The phone and the pretend phone both are one, so recording, sealing and checking are the same code for both.
- **The recorder** ([record.ts](../apps/web/src/lib/record.ts)) never stops the camera between two moves. Each part begins where the last one ended.
- **The worker** ([examine.worker.ts](../apps/web/src/lib/examine.worker.ts)) checks the seal first. Only then it opens the pictures, which come from a stranger.
- **Files from strangers** are read with limits on each length. Tests cut a file at each byte and expect a clean refusal.

## The API

| Request | Answer |
| --- | --- |
| `POST /api/films` `{ request }` | `{ sealed }`, a ticket with the first move |
| `POST /api/films/next` `{ sealed, print }` | `{ sealed }`, with the next move, or without one after the sixth |
| `GET /api/key` | The public key |
| `GET /api/health` | `{ "status": "ok" }` |

`request` and `print` are SHA-256 in base64url. Anything else in a body is refused.

## Settings

| Name | Meaning |
| --- | --- |
| `SIGNING_KEY` | The private key as JSON. `npm run key -- signing-key.json` makes one. Needed on Vercel. Without it, a server on your computer makes a new one at each start |
| `PORT`, `HOST` | Where the server listens, 3003 on this computer only |
| `REQUESTS_PER_MINUTE` | From one address, 60 |
