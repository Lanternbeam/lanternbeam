# Your home in 3D

Your home from above with your devices in it. It is in the **Map** tab: press **3D** at the top. Each look dresses it its own way: a castle in Wizard, a base or a steel city in Galaxy, lines of light in JARVIS.

![A made-up home](images/3d-map.webp)

## Use it

- **30°**, **45°** and **Top** tilt the view. Drag sideways to turn it, and pinch to zoom. On a computer, hold Ctrl or Command while you scroll to zoom.
- Press a room to move in. Everything in it is beside or below the picture. **Whole floor** or Escape goes back.
- Press a light or switch to turn it on or off. Locks and garage doors ask first. On a phone, press the room first.
- A room lights up while a light is on in it.

## Get one

It comes from a file that describes your home. You need to be an administrator to load it.

1. Take photos of each room from several corners.
2. Give them to an AI assistant with this page and [the example](../examples/practice-3d-map.json), and ask for such a file. Say which rooms you have in Home Assistant, and give a few measurements for the right size.
3. Open **Map**, press **3D** and **Load a 3D map** and choose the file.
4. Press **Place devices** and drag each one to where it is.

The file shows how you live, so keep it private. It is kept with the page's settings, and only people who sign in can see it. **Save a copy** gives it back with the places of your devices.

To leave a device out, turn it off in the setup of the flat [Map](map.md#4-place-the-devices).

## Floor plan, 3D map or both

In **Settings**, open **Map** and choose what the Map tab shows, for everyone. With **Both**, there is a switch at the top of the tab, and each browser remembers what it showed last. The map you turn off is kept.

## What is in the file

Everything is in feet: `x` from left to right, `d` from the front of the home to the back, and `y` up from the floor. Turns are in radians. Walls are drawn 4 feet high, so you can look in.

```json
{ "lanternbeam": "3d-map", "house": { "bounds": [], "corners": [], "rooms": [], "parts": [], "spots": {} } }
```

| | |
|---|---|
| `bounds` | `[x, d, x, d]`, the whole drawing from one corner to the other |
| `corners` | Where a tower may stand, each `[x, d]` |
| `rooms` | Each has `area`, the room's id in Home Assistant, `name`, `at` `[x, d]` for its middle, and `size` in feet. Two may share an area |
| `spots` | Where devices are, such as `"light.desk": [x, d, y]`. The rest get a place around the middle of their room |
| `parts` | What is drawn, each a list that starts with its kind |

| Part | Values after the name |
|---|---|
| `floor` | stuff, outline as `[[x, d], …]`, `y` |
| `wall` | start `[x, d]`, end `[x, d]`, openings as `[[from, to, kind], …]` along the wall. Kinds: `gap`, `window`, `high` for a high window, `door` of wood, `white` for a white door |
| `box` | stuff, middle `[x, d]`, size `[wide, deep, high]`, `y`, turn |
| `post` | stuff, middle `[x, d]`, radius, height, `y`, radius at the top |
| `block` | stuff, outline, height, `y` |
| `mat` | stuff, middle `[x, d]`, size `[wide, deep]`, `y`, `true` when it is round |
| `rail` | stuff, start `[x, d, y]`, end `[x, d, y]`, thickness |

Stuff is a color such as `#8a5c35`, or one of `wall`, `cap`, `trim`, `base`, `glass`, `tile`, `wood`, `carpet`, `planks`, `stone`, `rug`, `sun` and `round`.
