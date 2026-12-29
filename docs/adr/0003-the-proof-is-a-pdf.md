# 3. The proof is a PDF

## The question

The film with its sensor values and signature has to get from one phone to the other, without a change to a single byte.

## Compared

| Way | For | Against |
| --- | --- | --- |
| A video file | Everybody can play it | Messengers make films smaller, which breaks the seal. No good place for sensor values |
| Our own kind of file | Simple | Phones do not know it. The share menu of browsers [only takes some kinds](https://web.dev/articles/web-share), and people do not trust what they cannot open |
| A PDF with the film inside | Can be shared from the browser, is sent as it is, and opens everywhere | We have to write a PDF |

## Decided

A PDF. Its page shows what was asked for and one large picture from each move, so it is useful without this website, and it says that the pictures alone prove nothing. Writing it takes 60 lines, in `packages/witness/src/paper.ts`, and needs no library.
