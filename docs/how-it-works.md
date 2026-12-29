# How it works

## The way of a film

1. **Somebody asks.** The page makes a request: what to film, who asks, two random words, and a number. All of it is in the link, behind the `#`, which browsers never send to a server.
2. **The other person opens the link** on their phone. The page asks for the camera and the motion sensor, and sends a fingerprint of the request to the server.
3. **The server says one move.** For example "step to the left". The phone films for 3.5 seconds, makes a fingerprint of the pictures and the sensor values, and sends only that. Then it gets the next move. There are six.
4. **The server signs** which moves it asked for, when, and which fingerprints came back at what time.
5. **The film becomes a PDF.** The page in it shows one picture for each move, so everybody can open it. The film, the sensor values and the signature are inside. It goes from one person to the other by WhatsApp, e-mail, or any other way.
6. **The person who asked opens the PDF** on the website. Everything is checked on their own device.

## What is checked

**The seal.** The signature is from the server, the fingerprints fit the pictures, the request is the right one, and each part took as long as the server waited for it.

**Picture and sensor.** Up to 100 points are followed from picture to picture (Lucas and Kanade, in three sizes, forwards and backwards). While somebody turns the phone, the middle of the picture has to move as the motion sensor says. Lens, delay and the constant error of the sensor are not known, so they are estimated from the film. `mismatch` is what remains, as a part of the movement.

**Depth.** On a side step, near things move further than far ones. For a photo or a screen there is always one flat view that explains all points. The check looks for the best flat view (a homography, found with RANSAC) and counts the points that do not fit. `depth` is their share, as the average of the side steps.

**The moves.** Turns are read from the sensor, "closer" and "back" from the size of things, and side steps from the movement that is left after the turning is taken away. One move may be missed.

The worst of these marks decides. When one is between "good" and "bad", the answer is "not sure", and not a guess.

## Which tricks it is for

| Trick | What gives it away |
| --- | --- |
| A photo, on paper or on a screen | No depth |
| An old film on a screen | No depth, and the picture moves on its own |
| An old film in place of the camera | The picture does not move with the sensor |
| An old film with its own old sensor values | Other moves than the ones that were asked for |
| Trying again until the moves fit an old film | Moves come from a secret and the number of the film. Asking again gives the same ones |
| Changing pictures afterwards | The fingerprints |
| A film for somebody else | The fingerprint of the request |

## Results

`npm run measure -- 40 5001` makes 40 films of each kind. These rooms were new to the check. Its limits were chosen with other ones.

| Film | Looks live | Not sure | Does not fit | Mismatch, least / middle / most | Depth | Moves made |
| --- | --- | --- | --- | --- | --- | --- |
| A real thing, filmed live | 36 | 3 | 1 | 0.06 / 0.11 / 0.22 | 0.03 / 0.31 / 0.49 | 5.00 / 6.00 / 6.00 |
| A photo in front of the camera | 1 | 6 | 33 | 0.11 / 0.20 / 0.40 | 0.00 / 0.02 / 0.13 | 6.00 / 6.00 / 6.00 |
| An old film on a screen in front of the camera | 0 | 1 | 39 | 0.48 / 1.00 / 1.00 | 0.06 / 0.17 / 0.45 | 4.00 / 6.00 / 6.00 |
| An old film instead of the camera | 0 | 0 | 40 | 0.64 / 1.00 / 1.00 | 0.00 / 0.21 / 0.52 | 2.00 / 4.00 / 6.00 |
| An old film with its own sensor values | 0 | 1 | 39 | 0.08 / 0.45 / 1.00 | 0.00 / 0.21 / 0.52 | 0.00 / 1.00 / 4.00 |

- **One photo of 40 was accepted.** It reached a depth of 0.13, and everything above 0.12 counts as deep. Below 0.05 counts as flat. In between, the answer is "not sure".
- **One honest film of 40 was refused.** The things in it cover only a small part of the picture, so most points are probably on the table and the wall. That is why the page asks for other things around it.
- In another 60 rooms (`4001` to `4060`), 49 honest films were accepted, 11 were "not sure" and none was refused. Of 60 photos, none was accepted.

An earlier version asked for the same direction twice, for example to turn left and later left again. Then the thing left the picture, and 3 of 24 honest films were refused. Now a move is always followed by its opposite, if the same kind comes again.

## What it cannot do

- **All numbers above are from made-up films.** Rooms, hands, lenses and sensors come from `packages/witness/src/simulate.ts`. The camera code was tested in Chrome with a pretend camera and a pretend sensor. No real phone has been tested yet.
- **It does not say that the thing is good.** It says that somebody filmed something in front of them, now. Look at the film.
- **It can be fooled with much effort.** Somebody who draws a 3D scene in real time, and feeds in a camera and a sensor that fit it, passes. That needs a changed phone and a model of the thing. For a lot of money, go there yourself.
- **Somebody can film a real thing that is not theirs.** The two words on paper show that they were next to it at that time, and no more.
- **A flat thing on a flat wall** looks like a photo. There have to be other things around it.
- **Phones that steady the picture** move it a little on their own. The check finds the lens from the film, so some of that is covered, but strong steadying could end in "not sure".
- The person who films needs a phone with a motion sensor, and a connection during the half minute.
