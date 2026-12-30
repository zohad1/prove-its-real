# Prove It's Real

[![CI](https://github.com/zohad1/prove-its-real/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/prove-its-real/actions/workflows/ci.yml)

**Try it: [prove-its-real.vercel.app](https://prove-its-real.vercel.app)**

**See it live before you pay for it.** Somebody sells a phone, rents out a flat, or reports a damaged car, and sends a photo. It can be old, stolen, or made by AI. Send them a link instead. They film the thing for half a minute, and make small moves that nobody could know before. Your phone then checks that the film is live.

![Asking for a film](docs/images/ask.webp)

- **No app, no account.** The other person opens a link and films.
- **Moves nobody can prepare.** Each of the six is chosen only when the one before it is filmed.
- **The film stays between the two of you.** It goes as a PDF by WhatsApp or e-mail. The server only signs fingerprints, and has no database.
- **Reasons, not only a verdict.** You see what fits, what does not, and the film itself.
- **"Not sure" is an answer.** The check does not guess.

![A film that was accepted, with the reasons](docs/images/verdict.webp)

![While filming: one move at a time](docs/images/filming.webp)

## Try it without a phone

The page **Try it here** has a pretend phone. Choose who holds it: somebody honest, somebody with a photo, somebody with an old film, or somebody very clever. The room is made up, but server, seal and check are the real ones.

## What it finds

40 films of each kind, in rooms that were never used while building the check:

| Film | Looks live | Not sure | Does not fit |
| --- | --- | --- | --- |
| A real thing, filmed live | 36 | 3 | 1 |
| A photo in front of the camera | 1 | 6 | 33 |
| An old film on a screen in front of the camera | 0 | 1 | 39 |
| An old film instead of the camera | 0 | 0 | 40 |
| An old film with its own sensor values | 0 | 1 | 39 |

So it is a strong hint, and not a guarantee: one photo of 40 came through. These films are made up, too. No real phone has been tested yet. [How it works](docs/how-it-works.md) also says what the check cannot do.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run api      # the server, on port 3003
npm run dev      # the website, on port 5173
```

A phone only opens the camera on a secure address (`https`), so to film with a phone the website has to be deployed, or be reached through a secure tunnel.

| Command | What it does |
| --- | --- |
| `npm test` | Tests for the check, the seal, the PDF and the server |
| `npm run test:e2e -w apps/web` | Goes the whole way in Chrome, with a pretend camera |
| `npm run measure` | Makes real and faked films, and prints the table above |
| `npm run key -- signing-key.json` | Makes the key for a deployed server |

## Deploy

One project on Vercel, in the free plan. Set `SIGNING_KEY` to the content of the file that `npm run key` writes. Nothing else is needed.

## More

- [How it works, and what it cannot do](docs/how-it-works.md)
- [Architecture](docs/architecture.md) and [decisions](docs/adr)
- [Design notes](docs/design.md)

## License

[MIT](LICENSE)
