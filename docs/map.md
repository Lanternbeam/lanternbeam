# Put your home on a map

The **Map** tab shows your own floor plans with your devices on them. Press a room to zoom in and see and control everything in it. A [3D map](3d-map.md) can stand in the same tab, or take its place: see [Floor plan, 3D map or both](#floor-plan-3d-map-or-both).

![A floor, with made-up data](images/map.png)

These steps are also on the page itself: open **Settings**, then **Map**, and press the **i** beside **Floor plan**.

![Settings. 1: Settings. 2: Map. 3: how to make a floor plan map. 4: how to make a 3D map.](images/guide/hb-maps.png)

## Before you start

- **Be an administrator** in Home Assistant. Others see the map, but can't change it.
- **Use a computer.** It works on a phone too, but dragging small things is easier with a mouse.
- **Give your devices a room** in Home Assistant, under **Settings, Areas, labels & zones**. The rooms on the map are those areas, and a device appears in its own room by itself.

## 1. Get a picture of each floor

Use one picture for each floor, as PNG or JPEG. Any of these will do:

- The floor plan from the builder, the seller or a listing. If it is a PDF, take a screenshot of the page.
- A screenshot from a drawing program or a floor plan app on your phone.
- A photo of your own sketch on paper. Hold the phone straight above it, in even light, without a shadow.

What works best:

- **Dark lines on white.** Such a drawing is shown light on dark by itself. A colored plan is shown as it is.
- **Cropped close to the walls,** so the home fills the picture. Cut off the address, names and prices too.
- **All floors at the same scale and turned the same way,** if you have more than one.

The picture doesn't have to be to scale. You can [replace it later](#change-it-later), and the rooms stay where they are.

## 2. Add the first floor

1. Open **Map**. If there is a switch at the top, choose **Floor plan**.
2. Press **Set up the map**. The setup page opens.
3. Type the name of the floor, such as Downstairs.
4. Press **Choose its picture** and pick the picture.

![The first floor. 1: its name. 2: Choose its picture.](images/guide/map-start.png)

## 3. Draw the rooms

1. Under **Room to add**, choose a room and press **Draw it**.
2. On the plan, press in one corner of the room, drag to the opposite corner and let go.
3. Do the same for the next room.

![The setup. 1: the room to add. 2: Draw it. 3: change a room that is there. 4: Done.](images/guide/map-draw.png)

- **Not quite right?** Press the room on the plan, or **Change** beside its name. Drag the room to move it, or a corner to change its size.
- **Not a rectangle?** Open the room and press **Add another part**, then draw the rest. A room can have up to eight parts, so an L-shaped room is two.
- **Wrong room?** Open it and press **Take off the map**. Your devices stay as they are in Home Assistant.
- **A room isn't in the list?** It isn't an area in Home Assistant yet. Add it there and refresh the page.

## 4. Place the devices

1. Press a room. The devices of that room are already in it.
2. Drag each one to where it is. With the keyboard, choose a device and use the arrow keys.
3. Turn off what you don't want on the map with the switches beside the plan. Equipment with many switches of its own, such as a speaker, is left off until you turn it on.
4. Press **Whole floor** for the next room.

![A room in the setup. 1: drag a device. 2: add another part. 3: leave a device out.](images/guide/map-place.png)

Everything is saved as you go.

## 5. Add more floors, and finish

1. For the next floor, go back to **Whole floor** and use **Add a floor** at the bottom. There can be six.
2. Press **Save a copy**. That is your backup: one file with the whole map and its pictures. It shows your home, so keep it private.
3. Press **Done**, then **Back to your home**.

![A room, with made-up data](images/map-room.png)

## Change it later

Open **Set up the map** again. Below the rooms you find:

| Button | What it does |
|---|---|
| **Replace the picture** | Puts in a better picture. Rooms and devices keep their places, so use the same outline and crop |
| **Show the picture as it is**, **Show light on dark** | Changes between your own colors and light lines on dark |
| **Hide the room names** | For a picture that has the names on it already. The map then shows only each room's temperature |
| **Remove this floor** | Takes the floor off, with its rooms and places. It asks first |
| **Save a copy**, **Load a saved map** | Keeps the map in a file, brings it back, or takes it to another copy of Lanternbeam |

## Floor plan, 3D map or both

In **Settings**, open **Map** and choose what the Map tab shows, for everyone. With **Both**, there is a switch at the top of the tab, and each browser remembers what it showed last. The map you turn off is kept.

## If something is wrong

| What you see | What to do |
|---|---|
| "That file could not be read as a picture" | Use PNG or JPEG. For a PDF, take a screenshot. |
| "There are too many pictures waiting to be removed" | Wait an hour. Pictures you replaced are cleared by then. |
| A device isn't on the map | In Home Assistant, give it a room. Then open that room in the setup and check its switch. |
| A device is in the wrong room | Change its room in Home Assistant. |
| The plan is hard to read | Try **Show the picture as it is**, or use a picture with darker lines. |
| There is no Map tab | An administrator has to add a map first, or it is turned off in **Settings**. |

## Good to know

- On a computer, pressing a light or switch on the floor turns it on or off right away. Locks and garage doors ask first. On a phone, press the room first.
- Footprints walk around in a room while its motion sensor reports motion, and the device that sees it glows red and orange. Both stop 30 seconds after the last motion, or sooner if you choose so in the Settings tab, and new motion starts the time again. A camera reports only moments, not how long something moves. Google's Nest cameras report a visit once, and nothing more until it has been quiet there for a while, so a motion sensor follows a room better. With "Reduce Motion" turned on in your device's settings, they stand still.
- A door sensor glows and brings footprints when its door opens or closes, also for the time you chose. They are in the sensor's own room, or in another one that you choose in the Settings tab, such as the porch for the kitchen door.
- A picture that is shown as it is gets icons in ink and parchment colors. A drawing shown light on dark gets blue ones.
- JARVIS and Galaxy draw the same floor plan as a space station, and Wizard puts it on parchment. You set it up only once.
- The pictures are kept with the page's settings and shown only to people who are signed in. View-only people see the map too, without the controls.
