// What the i buttons beside Floor plan and 3D map explain, and the text to give to Claude for a 3D map. No page access, so it can be tested alone. maphelpview.js shows it.
import { isShown, thingsIn } from './map.js'

export const PLAN_STEPS = [
  'Get a picture of each floor, as PNG or JPEG: a builder’s floor plan, a screenshot of one, or a straight photo of your own sketch. Dark lines on white work best. Cut off the address.',
  'Open the Map tab. If there is a switch at the top, choose Floor plan. Press “Set up the map”.',
  'Type the name of the floor, press “Choose its picture” and pick the picture.',
  'Under “Room to add”, choose a room and press “Draw it”. Drag on the plan from one corner of the room to the opposite one. Do this for each room. For a room that isn’t a rectangle, press “Add another part” and draw the rest.',
  'Press a room you have drawn. Its devices are already in it. Drag each one to where it is. The switches beside the plan take a device off the map.',
  'For another floor, go back to the whole floor and use “Add a floor” at the bottom.',
  'Press “Save a copy” to keep a file with the whole map, then press “Done”.',
]
export const PHOTO_TIPS = [
  'Take 3 to 6 photos of each room: one from every corner you can stand in, and one from the doorway. Hold the phone level and sideways, at chest height.',
  'Get the floor, the whole wall, and the doors and windows in the picture. Let neighboring photos overlap. Daylight with the lights on is best.',
  'Measure one long wall in each room, or write down the sizes from your floor plan.',
  'Put away papers, screens and anything private first. No people in the picture.',
  'Use JPEG or PNG. On an iPhone, choose Settings, Camera, Formats, Most Compatible before you start.',
]
export const CLAUDE_STEPS = [
  'In Claude, start a new chat. “Code execution and file creation” must be on under Settings, Capabilities.',
  'Paste the text below. Add a picture of your floor plan, if you have one, and the measurements.',
  'Add the photos of one or two rooms at a time and say which room they show. Claude draws the walls first, then each room.',
  'Ask for a picture of the result from above, compare it with your home, and say what is wrong: “The sofa is on the other wall.”',
  'A chat takes about 20 files. When it is full, ask for the file so far, start a new chat, paste the same text, and add that file and the next photos.',
  'When all rooms are in, ask for the finished JSON file and download it.',
]
export const LOAD_STEPS = [
  'Open the Map tab. If there is a switch at the top, choose 3D. Press “Load a 3D map” and pick the file. If a 3D map is there already, press “Place devices”, then “Load another”.',
  'Press “Place devices” and drag each device to where it is. It is saved as you go.',
  'To change something later, press “Save a copy” there, give that file to Claude with the same text, say what to change, and load the new file. Your devices keep their places.',
]
export const TROUBLE = [
  ['“That file is not a 3D map”', 'Claude gave something else, or the file is larger than 400 KB. Tell Claude these words and ask for the file again.'],
  ['“The 3D map in that file was not accepted”', 'A part has a value too many, too few or of the wrong kind. Ask Claude to check every part against the format in the text. Nothing was changed.'],
  ['A room says “No devices”', 'Its id in the file isn’t the one in Home Assistant. Copy the text again, give it to Claude with the file, and ask it to correct the ids.'],
  ['The home is mirrored', 'Say: “It is mirrored. x goes from left to right when you stand in front of the home and look at it.”'],
]

// Every room of Home Assistant with the devices that can be on the map, also a room without any.
export function roomsFor(rooms, states, reg, kit, map) {
  return reg.areas.map(a => {
    const room = rooms.find(r => r.id === a.area_id), things = room ? thingsIn(room, states, reg, kit).filter(t => isShown(t, map || { show: {} })) : []
    return { id: a.area_id, name: a.name, floor: reg.floors?.find(f => f.floor_id === a.floor_id)?.name || '', things: things.map(({ id, name, kind }) => ({ id, name, kind })) }
  }).sort((a, b) => a.floor.localeCompare(b.floor) || a.name.localeCompare(b.name, undefined, { numeric: true }))
}

// A very small home that has one of every part. A test checks it with the same rules as a file someone loads.
export const SMALLEST = { lanternbeam: '3d-map', house: {
  bounds: [0, 0, 20, 14], corners: [[0, 0], [20, 0], [0, 14], [20, 14]],
  rooms: [{ area: 'living_room', name: 'Living Room', at: [6, 7], size: 12 }, { area: 'kitchen', name: 'Kitchen', at: [16, 7], size: 10 }],
  spots: { 'light.floor_lamp': [1.5, 12.5, 4.5] },
  parts: [
    ['block', 'base', [[-1, -1], [21, -1], [21, 15], [-1, 15]], .5, -.6], ['floor', 'wood', [[0, 0], [12, 0], [12, 14], [0, 14]], .02], ['floor', 'tile', [[12, 0], [20, 0], [20, 14], [12, 14]], .02],
    ['wall', [0, 0], [20, 0], [[3, 7, 'window'], [9, 12, 'door']]], ['wall', [0, 14], [20, 14], [[14, 18, 'high']]], ['wall', [0, 0], [0, 14], []], ['wall', [20, 0], [20, 14], []], ['wall', [12, 0], [12, 14], [[5, 9, 'gap']]],
    ['mat', 'rug', [6, 7], [8, 5], .04, false], ['box', '#6b7f8c', [6, 11], [7, 3, 1.4], 0, 0], ['box', '#6b7f8c', [6, 12.2], [7, .6, 2.8], 0, 0],
    ['post', '#8a5c35', [16, 5], 1.8, .2, 2.4, 1.8], ['post', '#3c3c3c', [16, 5], .3, 2.4, 0, .2], ['rail', '#6b3a22', [1, 1, 3], [1, 6, 3], .2],
  ] } }

const FORMAT = `The file is JSON: { "lanternbeam": "3d-map", "house": { "bounds", "corners", "rooms", "spots", "parts" } }. All five are required. corners may be [] and spots may be {}.

Everything is in feet. x goes from left to right when you stand in front of the home and look at it, d from the front of the home to the back, y up from the floor. Turns are in radians, counterclockwise from above.

bounds: [x, d, x, d], the lowest and the highest corner of the whole drawing.
corners: outer corners of the home where a tower may stand, each [x, d]. At most 20.
rooms: each { "area": id, "name": up to 40 characters, "at": [x, d] of its middle, "size": about how many feet across }. At most 60. Two may share one area, such as a kitchen and its breakfast corner.
spots: where devices are, such as "light.floor_lamp": [x, d, y]. At most 400.
parts: what is drawn, at most 3000. Each is a list with exactly these values, in this order:
["floor", stuff, outline, y]
["wall", [x, d] start, [x, d] end, openings]
["box", stuff, [x, d] middle, [wide, deep, high], y, turn]
["post", stuff, [x, d] middle, radius, height, y, radius at the top]
["block", stuff, outline, height, y]
["mat", stuff, [x, d] middle, [wide, deep], y, true if round or else false]
["rail", stuff, [x, d, y] start, [x, d, y] end, thickness]

outline: 3 to 80 points [x, d]. y: how high the underside is above the floor.
openings: [[from, to, kind], …] in feet along the wall from its start, in order and not overlapping, or []. At most 20. Kinds: gap, window, high (a high window), door (wood), white (a white door).
stuff: a color with lowercase letters such as "#8a5c35", or one of: wall, cap, trim, base, glass, tile, wood, carpet, planks, stone, rug, sun, round. rug, sun and round are patterns for mats.
Every number is between -500 and 500. The file is smaller than 400 KB. No comments and no other fields.`

const list = (rooms, devices) => rooms.map(r => `- ${r.name}: ${r.id}${r.floor ? ` (${r.floor})` : ''}${devices ? r.things.map(t => `\n  - ${t.name}: ${t.id}`).join('') : ''}`).join('\n')
export const promptFor3d = (rooms, devices = true) => `I want a 3D map of my home for Lanternbeam, a page for Home Assistant. Please make it as one JSON file that I can download, from the photos, floor plan and measurements I give you.

How to work:
1. Ask me for the floor plan and measurements first. If I attach a 3D map file you made before, continue from it and keep its spots and everything I don't mention.
2. Draw the floors and walls of the whole floor first, with doors and windows. Show me a picture of it from above and let me correct it.
3. Then furnish one room at a time from its photos. Build each piece from a few simple parts in its real colors: a sofa is a seat, a back and two arms. Draw the large things that make the room recognizable and leave out clutter, people, screens' contents, papers and house numbers.
4. Where photos and plan differ, believe the photos. Tell me what you had to guess.
5. Walls are always drawn 4 feet high, so you can look in. Keep furniture at its real size.
6. If I give you more than one floor, draw them side by side in the same file, 6 feet apart, never on top of each other.
7. Before you give me the file, check it with code: it is valid JSON, each part has exactly the values listed, all numbers are in range, and every room and device id is spelled as in my list.

${FORMAT}

A very small example:
${JSON.stringify(SMALLEST)}

My rooms in Home Assistant, with the id to use as "area". For a place that isn't here, such as a hall, make up a short id of letters, digits and _.
${list(rooms, devices)}
${devices ? '\nUnder each room are its devices. Add one to spots only when you can see in a photo where it is, or when I tell you. I place the others myself.\n' : '\nLeave spots empty, unless a file I attach has some. I place the devices myself.\n'}`
