# Lens on your desk

Point a phone at a printed card and a working converging lens appears on top of it. Drag a slider to move the object, and the light rays and the image follow straight away. It runs in the phone's browser, so there's no app to install.

Many Nigerian secondary schools lack working physics equipment. A lens experiment normally needs a lens, a holder, a light source and a screen; this one needs a phone and a sheet of paper.

**This is an early prototype. It has not been tested with students**, and nobody has measured whether it helps them learn.

## What it does

- Draws the principal axis, the lens, both focal points, the object, three light rays and the image, all attached to the card.
- Has one slider for object distance and one for focal length.
- Explains the result in a line of text, such as "The image is real, upside down and smaller."
- Includes a 3D preview with the same scene and sliders for when there's no camera or no card.

Camera video never leaves the phone. The project has no server code, accounts or analytics.

## Use it

1. Print [`card/card.pdf`](card/card.pdf) at "Actual size". It's an A5 page, and A4 paper works too. Matte paper is best because glossy paper reflects light into the camera.
2. Lay the card flat in good light, with the text edge nearest you.
3. Open the page, tap **Start**, then **Use my camera**.
4. Hold the phone above the card until the lens appears. Then lower the phone and move back a little for a better view of the arrows.

If the card isn't found, move closer so it fills most of the screen's width.

## Run it on your computer

You need Node.js 20.19 or later in the 20 series, or 22.12 and up.

```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development version |
| `npm run dev:phone` | The same over HTTPS, so phones on your Wi-Fi can open it |
| `npm test` | Runs the physics tests |
| `npm run build` | Checks types, then writes the finished site to `dist/` |
| `npm run preview` | Serves the finished site on your computer |
| `npm run card` | Rebuilds the card and its tracking file |

### Open it on a phone

Phone browsers only allow the camera on HTTPS pages, which is why this needs its own command.

1. Connect the phone and computer to the same Wi-Fi.
2. Run `npm run dev:phone` and type the "Network" address into the phone, including `https://`.
3. The phone warns you about the certificate, because your computer made its own. On iPhone Safari choose **Show Details**, then **visit this website**. On Android Chrome choose **Advanced**, then **Proceed**.

If the page doesn't load, turn off any VPN and check that your firewall lets Node.js accept connections.

## The physics

The app uses the thin lens equation with the real-is-positive convention, where `u` is the object distance, `v` the image distance and `f` the focal length:

```
1/f = 1/u + 1/v      so      v = u × f / (u − f)
m = −v / u           (a negative m means the image is upside down)
```

| Object position | Image |
|---|---|
| u > 2f | Real, upside down, smaller |
| u = 2f | Real, upside down, same size |
| f < u < 2f | Real, upside down, larger |
| u = f | No image; the refracted rays are parallel |
| u < f | Virtual, upright, larger, on the object's side |

Three rays leave the tip of the object, and each one follows its own rule:

1. Parallel to the axis, then through the far focal point.
2. Straight through the centre of the lens.
3. Along the line through the near focal point, then parallel to the axis.

The code never tells the rays where the image is. The tests check that they meet at the image tip anyway, for 24 combinations of `u` and `f`. For a virtual image, dashed lines trace the rays back to where they seem to come from.

Within 1% of the focal point, the app treats the object as being exactly on it. This avoids dividing by a number close to zero.

## Tested devices

| Device | Result |
|---|---|
| iPhone 11, iOS 18.4 | Works |
| Huawei Y9s (Android version and browser not recorded) | Works |

The author tested both by hand. No other phones have been tried.

## Known limits

- **iOS 27:** a user of MindAR, the tracking library, [reports that it fails there](https://github.com/hiukim/mind-ar-js/issues/581). We haven't tested it. The 3D preview doesn't use MindAR.
- **MindAR's last release was in January 2024**, so a fix may not come. Only `src/tracking/mindarTracker.ts` depends on it, which keeps a replacement manageable.
- Finding the card takes a fairly high viewpoint. In a simulation it worked up to 55° from directly overhead and failed at 60°; once found, tracking held to 80°.
- Glare, dim light or a curled card can make tracking shaky.
- Browsers don't reveal a camera's exact zoom, so the app uses a typical value. On some phones the scene may look slightly too tall or too short.
- The scene is drawn at about a third of life size. "30 cm" on the slider is roughly 10 cm on the desk.
- It models an ideal thin lens, with no blur or colour fringing.
- The first visit needs an internet connection and downloads about 1.1 MB for AR.

## Change the card

Edit `tools/make-card.mjs` and run `npm run card`. This uses your installed Chrome or Edge to write the PDF and `public/targets/card.mind`, the list of details the phone looks for. The two must match, so print the card again after any change to the pattern.

## Put it online

`npm run build` produces a folder of plain files that any static host can serve, as long as it uses HTTPS.

**From a Git repository** (Netlify, Cloudflare Pages and similar): connect the repository, then set the build command to `npm run build` and the output folder to `dist`. If the build complains about the Node version, set the `NODE_VERSION` environment variable to `22`.

**By hand:** run `npm run build` and upload the contents of `dist/`. File paths are relative, so the site also works from a sub-folder such as `example.com/ar-lens-lab/`.

Afterwards, open the public address on a phone and check three things: there's no certificate warning, the camera starts, and the card is found.

## How the code is organised

| Folder | Contents |
|---|---|
| `src/physics` | The lens equation, rays and captions, with no 3D or browser code |
| `src/scene` | The 3D experiment, shared by both modes |
| `src/modes` | 3D preview and AR |
| `src/tracking` | Camera access and card tracking |
| `src/ui` | Sliders and messages |
| `src/vendor/mindar` | An unmodified copy of MindAR's built files |
| `tools`, `card` | The card generator and what it makes |

[NOTES.md](NOTES.md) explains how the tracking and ray drawing work.

## Credits

Built with [Three.js](https://threejs.org) (MIT) and [MindAR](https://github.com/hiukim/mind-ar-js) (MIT), which includes TensorFlow.js (Apache-2.0). The card design is original, and a script in this repository generates it.
