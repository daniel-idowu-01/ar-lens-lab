# How it works, in plain language

These notes are for explaining the project out loud. File names are there so you can open the code alongside.

## 1. How image tracking finds the card

The phone never "recognises a card" the way a person does. It matches small details.

**Before anyone uses the app**, `npm run card` studies the printed pattern and saves a list of its distinctive spots: corners and blobs where light meets dark. Each spot gets a short code describing how the brightness around it varies, a bit like a fingerprint. The list goes into `card.mind`.

**When the camera is on**, MindAR (the tracking library) does the same to a video frame and compares fingerprints. Some matches will be wrong, because a bit of table can resemble a bit of card. So it looks for a group of matches that agree with each other: could one flat card, tilted one particular way, explain all of them? The matches that disagree get thrown out.

That search is slow, so it only happens until the card is found. After that MindAR switches to a quicker job. It knows where the card was a moment ago, so it checks small patches near where they should be now and corrects its estimate. If too few patches match for several frames, it reports the card as lost and goes back to searching.

This explains the card's design. A mosaic of uneven triangles has hundreds of sharp corners and no repeats. A plain card has nothing to match, and a chessboard is bad for the opposite reason: every corner looks like all the others.

It also explains why finding the card is fussier than following it. In my simulation the card was first found up to 55° from directly overhead, while tracking held to 80°.

## 2. How the 3D scene stays attached

For each processed frame, the tracker answers one question: where is the card relative to the camera, and how is it turned? The answer is a **pose**, stored as a 4×4 grid of numbers called a matrix. You can treat the matrix as a function: give it a point on the card and it returns that point's position in front of the camera.

Three things use it:

1. The video plays at the back of the page.
2. A see-through 3D canvas sits exactly on top.
3. Everything in the 3D scene lives in one group, called the anchor. Each new pose moves the anchor, and the lens, rays and labels all move with it.

Nothing is really attached to the card. We redraw the scene in the right place often enough that it looks attached. In web terms, the pose is state and the scene is rendered from it.

For the illusion to hold, the 3D camera must see the world as the phone's camera does, with the same zoom and the same cropping. The `fit` function in `src/modes/ar.ts` handles that.

The tracker also smooths the pose. Without smoothing, tiny errors make the scene shiver; with too much, it lags behind your hand.

## 3. How the rays are calculated

The physics is flat, 2D geometry. Put the lens at x = 0 and the axis at y = 0, with light travelling left to right. The object's tip is at (−u, h).

A ray is two straight pieces joined at the lens. So for each ray we need the height where it meets the lens, and its slope afterwards:

| Ray | Height at the lens | Slope after the lens |
|---|---|---|
| 1. Parallel, then through far F | h | −h / f |
| 2. Through the centre | 0 | −h / u |
| 3. Through near F, then parallel | −h × f / (u − f) | 0 |

The lens equation separately gives the image tip at (v, m × h).

**Worked example**, with f = 10, u = 30 and h = 5. The equation gives v = 30 × 10 / 20 = 15 and m = −0.5, so the image tip is at (15, −2.5). Now follow each ray to x = 15:

- Ray 1: 5 − (5/10) × 15 = −2.5
- Ray 2: 0 − (5/30) × 15 = −2.5
- Ray 3: −5 × 10/20 = −2.5, and it stays level

All three agree, although none of them used the lens equation. That's the main test in `src/physics/physics.test.ts`: two independent methods have to give the same answer.

**Object inside f:** v comes out negative, so the image is on the object's side. The rays spread apart after the lens and never meet. We extend them backwards as dashed lines, and those meet at the virtual image.

**Object at f:** rays 1 and 2 leave with the same slope, so they're parallel. Ray 3 would have to go straight up, so it isn't drawn.

**Close to f:** at u = 10.5 the image is 210 cm away. We cut every line at the edge of a fixed drawing area and say so in the caption.

## 4. The three hardest problems

### The tracking library didn't work with current Three.js

MindAR's ready-made Three.js connection asks for something that newer Three.js versions have removed, so the page fails before it starts. One option was to use an old Three.js. We chose to use only MindAR's tracking engine and write our own connection, `src/tracking/mindarTracker.ts`.

That took more work, but it paid off. We could release graphics memory that MindAR leaves behind on exit. And the rest of the app only sees a small interface, `CardTracker`, so a different library could take its place. That matters because MindAR hasn't had a release since January 2024, and one user reports that it fails on iOS 27.

### The card was found, but nothing appeared

In a test with a fake camera, tracking measured accurately and the "Point your camera" hint went away, yet the screen showed only the card. The cause was units. MindAR measures in pixels of the card image, so it placed the scene several hundred units away. Our 3D camera ignored anything beyond 50.

The accuracy test had passed because it compared positions *on the screen*, and a small near object covers the same pixels as a huge far one. We fixed it by converting every pose to card widths, then added a check on distance: 1.997 measured against a true 2. The lesson is that a passing test only covers what it measures. A screenshot caught this one.

### Browsers don't say how strongly a camera zooms

To draw something standing up from the card, you need the camera's focal length, and a web page can't ask for it. MindAR assumes the same vertical viewing angle for every camera. A phone held upright sees a much taller view than that, so upright objects would come out the wrong height.

We replaced that assumption with a typical value for a phone's main camera, based on the longer side of the picture, so it holds whichever way you turn the phone. It's still an estimate. If it's a bit wrong, the scene stays in place on the card but looks slightly too tall or too short.

## Questions you may be asked

**Why not WebXR, the browser's own AR system?** iPhone Safari doesn't support it. Image tracking needs only a camera and WebGL.

**Why does it need HTTPS?** Browsers only give the camera to secure pages, so that nobody on the network can tamper with a page that's using it.

**Is the video sent anywhere?** No. All tracking runs in the browser, and there's no server to send it to.

**How do you know the physics is right?** 58 automated tests cover the known textbook cases and check that the rays meet at the image. The physics code is separate from the 3D code, so the tests don't need a browser.

**Does it help students learn?** I don't know yet. It hasn't been tested with students, and that would be the next step.

**What would you improve first?** Try the TraceAR library as a replacement for MindAR, test on more low-cost Android phones, and put it in front of a class.

**Did you use AI to build it?** Answer this one honestly, in your own words. Know which decisions were yours and be ready to walk through the code.
