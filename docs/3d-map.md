# Your home in 3D

Your home from above with its furniture and your devices in it. It is in the **Map** tab: press **3D** at the top. Each look dresses it its own way: a castle in Wizard, a base or a steel city in Galaxy, lines of light in JARVIS.

![A made-up home](images/3d-map.webp)

**How it works:** you take photos of your rooms, Claude turns them into a file that describes your home, and you load that file. Another AI assistant that can read photos and make files may work too. This guide was written for Claude.

[Take the photos](#1-take-the-photos) · [Let Claude make the file](#2-let-claude-make-the-file) · [Load it](#3-load-it) · [Place your devices](#4-place-your-devices) · [Change it later](#change-it-later) · [If something is wrong](#if-something-is-wrong) · [What is in the file](#what-is-in-the-file)

## Before you start

- **Be an administrator** in Home Assistant. Only administrators can load a 3D map.
- **Have your rooms in Home Assistant,** under **Settings, Areas, labels & zones**, and your devices in them. That is how a device finds its room on the map.
- **Have a Claude account.** In Claude, **Code execution and file creation** must be on under **Settings, Capabilities**. In December 2026, [Claude's help page](https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude) listed it for every plan, also the free one. A whole floor is a lot of work for Claude, so a free plan may stop and continue later.
- **Find your floor plan,** if you have one. It isn't needed, but it gives the walls the right places and sizes.

You can start with one or two rooms and add the others later.

## 1. Take the photos

![A drawing. 1 to 4: stand in the corners. 5: stand in the doorway. Show the floor, the wall and the doors. Not too close, not tilted, and without people or papers.](images/guide/3d-photos.png)

**In each room,** take 3 to 6 photos:

1. One from every corner you can stand in, toward the opposite corner.
2. One from the doorway.
3. One more of anything that is hidden behind something else, such as a kitchen island.

**For each photo:**

- Hold the phone level and sideways, at chest height. Don't zoom in, and don't use the widest lens: it bends the walls.
- Get the floor in, and where the walls meet it. That shows Claude how large the room is.
- Get the doors and windows in, and let neighboring photos overlap.
- Use daylight with the lights on.

**Also:**

- **Measure** one long wall in each room, or take the sizes from your floor plan. Write them down as "Living room: 18 by 14 feet".
- **Photograph hallways, porches and the garage** if you want them on the map. For the outside doors, a photo from outside helps.
- **Put away what is private** first: mail, screens, medicine, keys, pictures of people. The photos go to Claude.
- **Use JPEG or PNG.** Claude's help page doesn't list the iPhone's own format, HEIC. Before you start, choose **Settings, Camera, Formats, Most Compatible** on the iPhone.
- **Sort them by room,** for example in one album for each room. Claude can't tell two bedrooms apart.

## 2. Let Claude make the file

### Copy the text for Claude

1. In Lanternbeam, open **Settings**, then **Map**, and press the **i** beside **3D map**.
2. Choose whether the names of your devices go with it. With them, Claude can already place the lamps and cameras it sees in the photos. Without them, you place everything yourself.
3. Press **Copy the text**.

![Settings. 1: Settings. 2: Map. 3: how to make a floor plan map. 4: how to make a 3D map.](images/guide/hb-maps.png)

![The help for a 3D map. 1: with or without your devices. 2: Copy the text.](images/guide/3d-text.png)

The text tells Claude how to work and exactly what the file must look like. It also has the rooms of your Home Assistant with their ids, which Claude can't guess.

### Give it to Claude

![A drawing. 1: paste the text. 2: the floor plan and measurements. 3: the photos of a room. 4: Claude shows the floor. 5: say what is wrong. 6: download the file.](images/guide/3d-claude.png)

1. Open [Claude](https://claude.ai/new) and start a new chat. Paste the text.
2. Add the picture of your floor plan and your measurements, and send it. Without a floor plan, describe the floor: "The front door opens into the hall. The living room is on the left, the kitchen behind it."
3. Claude draws the floors and walls first. **Ask to see it from above,** and correct it before you go on. Walls are easier to move while the rooms are empty.
4. Add the photos of one room and say which room it is: "These five show the living room. The first is from the doorway." Then the next room.
5. Look at each room and say what is wrong, in ordinary words.
6. When all rooms are in, ask: "Check the file against the format and give me the finished JSON file." Download it. Its name ends in `.json`.

**What you can say:**

- "The sofa is on the other wall, under the window."
- "The kitchen is too narrow. It is 12 feet wide."
- "The island has a white top and four stools on the left."
- "Leave out the toys and the laundry basket."
- "Put the floor lamp from my list in the corner by the window."
- "The porch goes around the corner of the house."

### When the chat is full

In December 2026, [Claude's help page](https://support.claude.com/en/articles/8241126-upload-files-to-claude) gave a limit of 20 files for one chat. A whole floor needs more, so work in parts:

1. Ask for the JSON file with everything so far, and download it.
2. Start a new chat and paste the same text.
3. Add that file and say: "Continue from this file. Next is the bedroom." Then add the next photos.

### More than one floor

One file holds one picture, and floors on top of each other would hide what is below. The text asks Claude to draw a second floor **beside** the first one. Both are then on the map at once, and you press a room on either of them. You can also begin with one floor and add the other later.

## 3. Load it

1. Open **Map** and press **3D** at the top. If there is no 3D, choose **Both** or **3D map** in **Settings**, under **Map**.
2. Press **Load a 3D map** and choose the file.

![The Map tab without a 3D map. 1: 3D. 2: Load a 3D map.](images/guide/3d-load.png)

If a 3D map is there already, press **Place devices** and then **Load another**. The new file takes the place of the old one, with its device places too, so press **Save a copy** first.

## 4. Place your devices

1. Press **Place devices**.
2. Drag each device to where it is. Press **Top** to look straight down, which makes it easier. The arrow keys move a device too.
3. Press **Done**. It is saved as you go.

![Placing devices. 1: drag a device. 2: Done. 3: Save a copy.](images/guide/3d-place.png)

To leave a device out, turn it off in the setup of the [floor plan map](map.md#4-place-the-devices).

## Use it

- **30°**, **45°** and **Top** tilt the view. Drag sideways to turn it, and pinch to zoom. On a computer, hold Ctrl or Command while you scroll to zoom.
- Press a room to move in. Everything in it is beside or below the picture. **Whole floor** or Escape goes back.
- Press a light or switch to turn it on or off. Locks and garage doors ask first. On a phone, press the room first.
- A room lights up while a light is on in it.

## Change it later

New sofa, or another room?

1. On the 3D map, press **Place devices**, then **Save a copy**. That file has your home and the places of your devices.
2. Start a chat in Claude. Paste the text from Settings again, add that file, and say what is different. Add photos if something is new.
3. Load the new file with **Load another**. Your devices keep their places, because Claude was told to leave them.

Keep the copy from step 1 until you have seen the new one.

## Floor plan, 3D map or both

In **Settings**, open **Map** and choose what the Map tab shows, for everyone. With **Both**, there is a switch at the top of the tab, and each browser remembers what it showed last. The map you turn off is kept.

## If something is wrong

| What you see | What to do |
|---|---|
| "That file is not a 3D map" | It isn't the JSON file, it has text around it, or it is larger than 400 KB. Tell Claude these words and ask for the file again. |
| "The 3D map in that file was not accepted" | One of the parts breaks a rule, often a value too many or too few. Ask Claude: "Check every part against the format with code, and correct it." The map you had is still there. |
| A room says "No devices" | Its id isn't the one in Home Assistant, or nothing is in that room there. Copy the text again, give it to Claude with the file, and say: "Correct the room ids." |
| The home is mirrored | Say: "It is mirrored. x goes from left to right when you stand in front of the home and look at it." |
| A device hangs in the middle of a room | Nobody has placed it yet. Drag it in **Place devices**. |
| Everything is too large or too small | Give Claude the length of one wall and ask it to scale the whole home. |
| "This browser can't draw in 3D" | Try another browser or device. The list of rooms still works. |
| Claude doesn't make a file | Turn on **Code execution and file creation**, see [Before you start](#before-you-start). |

## Privacy

- The file shows how you live, so keep it private. It is kept with the page's settings, and only people who sign in can see it. Don't put it in your GitHub copy.
- The photos and the text go to Claude and become part of that chat. The text has the names of your rooms, and of your devices if you choose so. It has no address, password or token.
- In Claude's settings, you can decide whether your chats may be used to improve it, and you can delete the chat when you are done.

## What is in the file

You don't need this to make a map: the text from Settings tells Claude all of it. It is here for who wants to write or correct a file by hand. [The example](../examples/practice-3d-map.json) is a small home.

Everything is in feet: `x` from left to right when you stand in front of the home, `d` from the front of the home to the back, and `y` up from the floor. Turns are in radians, counterclockwise from above. Walls are drawn 4 feet high, so you can look in.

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
| `wall` | start `[x, d]`, end `[x, d]`, openings as `[[from, to, kind], …]` in feet along the wall from its start, in order. Kinds: `gap`, `window`, `high` for a high window, `door` of wood, `white` for a white door |
| `box` | stuff, middle `[x, d]`, size `[wide, deep, high]`, `y`, turn |
| `post` | stuff, middle `[x, d]`, radius, height, `y`, radius at the top |
| `block` | stuff, outline, height, `y` |
| `mat` | stuff, middle `[x, d]`, size `[wide, deep]`, `y`, `true` when it is round |
| `rail` | stuff, start `[x, d, y]`, end `[x, d, y]`, thickness |

Stuff is a color with lowercase letters such as `#8a5c35`, or one of `wall`, `cap`, `trim`, `base`, `glass`, `tile`, `wood`, `carpet`, `planks`, `stone`, `rug`, `sun` and `round`. `rug`, `sun` and `round` are patterns for a `mat`.

All of it is checked when you load it. One wrong part, and the file isn't taken. The limits are 400 KB, 3000 parts, 60 rooms, 400 spots, 20 corners, 20 openings in a wall, 3 to 80 points in an outline, 40 characters in a name, and numbers from -500 to 500.
