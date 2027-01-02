# What has been built

The [version log](../CHANGELOG.md) says when each part was added. A tab shows only when Home Assistant has the equipment for it.

## See your home

| Part | What it does |
|---|---|
| **Home** | A photographed lighthouse: as many windows are lit as lights at home, with day, night and weather as outside. Around it are lights, climate, doors, cameras, weather, plugs, printers and solar. All lights turns every light in the house on or off, after asking. What your home doesn't have is left out |
| **Assistant** | Type a command or a question for Home Assistant's own assistant. The beam turns faster while it thinks. [More about it](jarvis.md#the-assistant) |
| **Devices** | One room at a time, listed by floor, with its lights, sensors, recent motion and cameras. The switch for all its lights is at the top, and + opens each light, or the room's scenes. A device shows up by itself once it has a room in Home Assistant |
| **Map** | Your own floor plans, with lights, locks, doors, motion, cameras and printers where they are. Press a room to zoom in and control it. Rooms glow while their lights are on. Footprints walk around in a room while a sensor or camera sees motion there or a door opens or closes, and that device glows. Names can be left out when your picture has them. [How to set it up](map.md) |
| **3D Map** | In the Map tab, with a switch, or in place of the floor plan: Settings decides. Your home from above, at 30 or 45 degrees or straight down, dressed for each look. Press a device to switch it, or a room to move in. Rooms light up while their lights are on. Claude makes the file from photos of your rooms. Administrators load it and place the devices. [How to make one](3d-map.md) |
| **Cameras** | Play live by themselves in their room and on the Security tab. Google starts only a few Nest cameras a minute, so one may count down first. On the dashboard of the setup page, a camera appears after it sees motion and leaves again after 10 minutes |
| **Lights** | Every light by room and floor. A room shows how many lights are on and has one switch for all of them; + opens it for each light with brightness and colors, and − closes it. Arrange puts floors, rooms and lights in your own order, and a light in another room, for you alone and on all your devices. A wall switch counts as a light when its name says light or lamp, or when it has a light's icon in Home Assistant, and an Insteon in-wall switch does unless its name or icon says otherwise; a plug that measures power never does. Turn off a whole room or the house |
| **Temperature** | Every temperature and humidity sensor by room. Printers and other equipment are listed apart |
| **Calendar** | Optional. Today on the dashboard, and any day, week or month on its own tab, from Apple, Google, a public calendar's link or any other calendar in Home Assistant. Each calendar can be switched on or off on the tab, for that browser only. It only reads. [How to set it up](calendar.md) |
| **Header** | The name of your home, the time, the version, and links to your other pages. Below it, the title of a page and its Close button stay in place while the page scrolls |

![A room, with made-up data](images/lanternbeam-devices.webp)

![The 3D map in two looks, with made-up data](images/3d-map.webp)

## JARVIS, the second look

Everyone chooses Lanternbeam, JARVIS, [Wizard](wizard.md) or [Galaxy](galaxy.md) for their own browser, when they sign in or in Settings. It works on a phone, a tablet and a computer. [More about it](jarvis.md)

| Part | What it does |
|---|---|
| **One screen** | Lights, climate, doors, cameras, weather, plugs, printers and solar together. What your home doesn't have is left out |
| **Assistant** | Type a command or a question for Home Assistant's own assistant. It never unlocks or opens a door, and it asks before a command that could cut power to equipment |
| **Map as a station** | Your whole floor picture as a space station, drawn in lines of light, with your devices on it. Rooms you haven't set up show too. With solar panels, it has solar wings that light up while they make power |
| **Pages** | Security, Devices, Solar, Bambu, People, Insights, Automations, Integrations and Settings |

![JARVIS, with made-up data](images/jarvis.png)

## Wizard, the third look

The same page as JARVIS in an old castle, on a phone, a tablet and a computer. [More about it](wizard.md)

| Part | What it does |
|---|---|
| **The castle** | As many of its windows are lit as lights at home. It is day or night there as outside, with the rain, snow or fog of your weather report |
| **Enchanted Map** | Your own floor pictures on parchment, with your devices on them |
| **Everything else** | The assistant and all pages of JARVIS, and also Sleep Number with past nights and every temperature |
| **Creatures** | House elves, an owl, a cat, a dragon and others visit the page or room they belong to, and a golden ball to catch flies in the Great Hall. They never press anything, and can be turned off |
| **Colors** | Midnight, Ruby, Emerald, Sapphire or Amber, for each browser |

![Wizard, with made-up data](images/wizard.webp)

## Galaxy, the fourth look

The same page as JARVIS, far out among the stars, on a phone, a tablet and a computer. [More about it](galaxy.md)

| Part | What it does |
|---|---|
| **Two sides** | The Rebels, cream, orange and green, or the Empire, black steel and red light. Each has its own names, lettering and pictures. Each browser chooses |
| **The forest base or the city** | As many windows are lit as lights at home, with the day, night and weather outside. The rim of the dish or a red blade on the tower shows when the assistant thinks or speaks |
| **Everything else** | The assistant and all pages of JARVIS, and also Sleep Number with past nights and every temperature |
| **Ships and robots** | They visit the page or room they belong to and never press anything. Press a flying one and it jumps away. They can be turned off |

![Galaxy, the Rebels, with made-up data](images/galaxy-accord.webp)

![Galaxy, the Empire, with made-up data](images/galaxy-bastion.webp)

## Equipment with its own tab or card

| Part | What it does |
|---|---|
| **Bambu Lab printers** | Progress, temperatures, filament by unit with color names, and each printer's power plug. Turning a plug off asks first and says if a print would end |
| **Printer pictures** | Every Bambu Lab printer as it looks: A1 mini, A1, A2L, P1P, P1S, P2S, P3C, X1, X1 Carbon, X1E, X2D, H2S, H2D, H2D Pro, H2C and H3C. It is lit while the printer's chamber light is on. On the H2 models and the H3C the heatbed light shines below the bed, by itself or with the chamber light: blue, and red while the bed is heating. The print head moves while the printer prints and stops when it stops. The switches of the lights are right below the picture, and beside it the temperatures, door, fans, plate, nozzle and total use |
| **Printer energy** | Any day, week, month or year, by hour, day, week or month, and when the power was on and off |
| **Enphase solar** | All inverters added together, power now, and energy for any day, week, month or year. The Envoy's own figures are shown separately |
| **Sleep Number beds** | Each side with its sleeper, position, presets and controls, and past nights with sleep score, restful and restless time |
| **Refrigerator** | Whether it has power, its temperatures and doors, and whether the alert in Home Assistant is on |

![The printer tab, with made-up data](images/printers.png)

![The solar tab, with made-up data](images/solar.png)

## People and privacy

| Part | What it does |
|---|---|
| **Sign-in** | With your Home Assistant name, password and two-step code. The page never keeps your password |
| **View only** | An administrator can make someone view only. Home Assistant itself then refuses their controls, everywhere |
| **Floor plans** | Kept with the page's settings and shown only to people who are signed in. They are never among the files anyone can open |
| **Camera choice** | An administrator picks which cameras view-only people see on this page |
| **Record of visits** | When each person signed in, how long they used the page, and which tabs, rooms and links they opened, for 90 days. Only administrators see it. It doesn't record what someone did with a device; Home Assistant's own Activity page shows that |
| **Safety questions** | Unlocking a door, opening a garage door, stopping a print and cutting power to equipment ask first |

## Make it your own

| Part | What it does |
|---|---|
| **Your own dashboard** | In Settings, under Dashboard, or with the Widgets button on the picture: choose the widgets you want and drag each one to the left, the middle or the right. Besides the usual ones there are a clock, a forecast, lights by room, room temperatures, scenes, cameras with motion, to-do lists, last night's sleep, recent motion and a button for each theme. Choose there too which four tabs Quick access opens. Every theme has the same widgets until you turn on widgets of its own for one, and you can choose others for the night, which show from sunset to sunrise. Home & Security and the picture stay where they are. On a computer or a tablet on its side nothing scrolls: when a side is too long for the screen, the page says which one. Home Assistant keeps it with your account, so everyone has their own, on every device |
| **Widgets of your own** | Say what you want to see, and Claude writes a widget that you paste in Settings. It shows your devices as values, charts, bars, switches, cameras or buttons. An administrator can share one with everyone in the home. Code in the custom folder can add widgets for everyone. See [Make it your own](customize.md) |
| **Settings tab** | The name, links, equipment, plugs, bed sides, which maps the Map tab shows and how long footprints stay on the map, without code. Each section opens and closes, and closed it says what is chosen |
| **Help with the maps** | In Settings, under Map, an i beside Floor plan and 3D map explains each step. The one for 3D has a text to copy for Claude, with the rooms of your home and the format of the file |
| **Your own logo** | In Settings, choose a picture from your device. It stands in the top left corner, in every look and for everyone who signs in. One press brings the standard logo back |
| **Custom folder** | Your own logo, colors, widgets and tabs. Updates never touch it |
| **Version number** | On the dashboard and at the top of Settings, in every look, so you can see which version your copy runs. When a newer one is out, administrators see it there, with what is new and how to update |
| **Updates** | Your copy looks for a new version once a week and offers it. You can also choose any other version, and go back to an older one. Your changes are kept, and a clash is reported instead of overwritten |
| **Two ways to run it** | On Cloudflare, or at home with Docker or Node |
| **Claude and ChatGPT** | Ask about your home in a chat through Home Assistant's own connection. The page doesn't need it |

## In Home Assistant, not in this app

These automations run in the maintainer's Home Assistant. They are not part of Lanternbeam, but they show what goes well with it.

- **Whole-house light switch:** hold the top button of one switch for all lights on, the bottom button for all off.
- **Refrigerator power watch:** if the plug goes off, it is turned back on and an alert goes to the phone. The Refrigerator card shows whether this automation is on. [Copy it](../examples/refrigerator-automation.yaml)
