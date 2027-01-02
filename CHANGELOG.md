# Version log

Numbered versions start with 1.0.0. Before that, Lanternbeam was one family's private page, changed several times a day and without version numbers, so those changes are listed by date.

## 1.9.1, January 2, 2027

- Each theme can have widgets of its own. At first every theme has the same ones. Turn on Own widgets in Settings, under Dashboard, and what you change there is only for the theme you are in. Turn it off to go back to the same widgets everywhere.
- Other widgets at night, in the same place in Settings. They show from sunset to sunrise, as Home Assistant's Sun says, and the dashboard changes by itself. This works for all themes together, or for one that has widgets of its own
- A new widget, Themes, with a button for each theme, so you can change how the page looks from the dashboard
- Quick access has at most four buttons. If you chose more, the first four stay

## 1.9.0, January 2, 2027

- The dashboard is yours to arrange, in every look. Press Widgets on its picture, or open Dashboard in Settings: drag each widget by its dots to the left, the middle or the right, or use its buttons, and take away what you don't need. Home & Security, the picture with the commands, the header and the tabs stay where they are
- Nine widgets to add: Clock, Forecast for the next five days, Lights by room with a switch for each, Room temperatures, Scenes, Cameras with motion, To-do lists with a box to tick, Last night's sleep, and Motion. A widget that needs something your home doesn't have says what is missing
- Home Assistant keeps your dashboard with your account, so it is the same on each of your devices and in every look, and nobody else's page changes. People who can only look can have their own too. Usual dashboard brings everything back
- Quick access opens the tabs you choose, up to eight, in the order you press them in the same place in Settings. Its buttons now have the names and icons of the tabs, so the one that opened Devices is called Devices instead of Home
- Make your own widgets with Claude. In Settings, under Dashboard, write what you want to see, give Claude the text and paste its answer. The widget is then ready to add like any other, in every look, and only you have it, until an administrator presses Share with everyone. It can show and control your devices, but holds no code
- Cards in the custom folder are widgets now, and no longer stand below the dashboard. They start on the left, and everyone can move them. New ones can have a name, a size and a place, see docs/customize.md. Every look shows them
- On a computer, and on a tablet on its side, the dashboard is exactly as high as the screen and doesn't scroll. A column with many widgets draws them smaller. When one more doesn't fit, Settings says which side is too long and leaves everything as it was. A dashboard made on a larger screen leaves out the last widgets of a side that is too long, and says so on the picture. A phone, and a tablet standing up, still scroll, so there everything fits

## 1.8.9, January 2, 2027

- The title of a page and its Close button stay in place while you scroll, on every page, in every look, on a phone, tablet and computer. Only what is below them moves, so you can close a page from anywhere in it. On the Map tab, the switch between the maps and the floors stay too
- The boxes that open from Settings, such as what is new and how to make a map, keep their title and Close in place as well
- A page's short explanation, such as the one on People, now stands below the title and scrolls away

## 1.8.8, January 2, 2027

- On the Devices page, the switch for all lights of a room is now at the top, beside the room's name. Press + to see each light and − to close them again. They start closed, and the browser remembers what you left open. Where a room has a light that stands for all of them, such as a Hue room, its brightness and colors stay in sight. The room's other devices stay where they were
- A room's scenes open and close with + and − too, on the Devices page and beside both maps
- The dashboard has All lights, On and Off, for the whole house, in every look. Both ask first and say how many lights will change. It reaches the same lights as the Lights page, never a printer, a plug that measures power, or the lights on network equipment. People who can only look don't see it
- An Insteon in-wall switch counts as a light whatever its name, unless the name says that it works something else, such as a fan, or you gave it an icon that is not a light's. Lights and Devices now agree on it in every room
- On the dashboard, the weather moved to the right, above Climate, and today's calendar to the left, below Home & Security
- On the Insights page, Power at the plugs is directly below Solar today, without a gap

## 1.8.7, January 2, 2027

- The Speak button is gone from the dashboard, in every look. Press Type a command and write what you want. The page no longer uses the microphone at all, and tells the browser never to allow it here. The assistant can still read its answers out loud: Speak answers in Settings turns that on or off

## 1.8.6, January 2, 2027

- Rooms on the Lights page start closed, with their name, how many lights are on, and the switch for the whole room. Press + to see each light with its brightness and colors, and − to close the room again. The browser remembers which rooms you left open
- Arrange, on the Lights page, puts your lights where you want them: drag floors, rooms and lights, or move them with the arrows, and choose another room for a light. A light that you put in another room goes on and off with that room's switch on the Lights page. Usual order brings everything back
- The order is your own. Home Assistant keeps it with your account, so it is the same on each of your devices and in every look, and nobody else's page changes. People who can only look can have one too

## 1.8.5, January 2, 2027

- Lights has a tab of its own, in every look. Until now the page opened from the dashboard, and no tab was marked while you were on it
- A wall switch that works a lamp now counts as a light: on the Lights page, in its room, on both maps and in the number of lights that are on. Home Assistant lists those as switches, so a room with nothing else was missing from Lights. The page goes by the name, such as Porch Light, or by a light's icon. Anything else can join: give it such a name or icon in Home Assistant. Plugs that measure power stay out, so that Turn all lights off can't stop a printer or a refrigerator

## 1.8.4, January 2, 2027

- Every Bambu Lab printer that Home Assistant knows now has a picture on its page, in every look. New are A1 mini, A1, A2L, P1P, P2S, P3C, X1, X1E, X2D, H2S, H2D, H2D Pro and H2C, beside the X1 Carbon, P1S and H3C
- The heatbed light of the H2 models and the H3C shows by itself below the bed, next to the chamber light. It is blue, and red while the bed is still heating up
- The print head moves while the printer is printing. It stops when the print is paused, done or stopped, and while the printer heats up or changes filament. It stays still with Calm on, or when your device asks for less motion
- The switches of a printer's lights are right below its picture, instead of at the end of its card. They are left out while the printer is out of reach

## 1.8.3, January 2, 2027

- Fixed: Nest cameras that said "Try again" on the Security tab, mostly after choosing another look. Google takes about 10 requests a minute for all Nest cameras of a home together, and each look started counting again. All looks now share one count, a camera that has to wait says for how many seconds and then starts by itself, and a refusal because of that limit is no longer shown as a fault. Press This one first to move a camera to the front
- A camera you just left plays on for a minute, so it is still there when you come back from another tab
- Up to nine Nest cameras start at once, instead of six. Cameras of other makes no longer wait for Google's limit

## 1.8.2, January 1, 2027

- In Settings, under Map, an i beside Floor plan and 3D map explains how to make each one, step by step, in every look and on the setup page. It also says whether you have one already
- The help for the 3D map has a text to copy for Claude: how to work from your photos, what the file must look like, and the rooms of your home with the ids that Claude can't guess. You choose whether the names of your devices go with it. The same help is on the 3D map's page while there is none
- New guides with pictures: [Put your home on a map](docs/map.md), and [Your home in 3D](docs/3d-map.md), from taking the photos to placing the devices, with what to do when something is wrong
- The other guides and their pictures show the page as it is now

## 1.8.1, January 1, 2027

- The floor plan and the 3D map are now together in the Map tab, with a switch between them, in every look. A room you have open stays open when you switch, and the browser remembers which map you used last. Old bookmarks still work
- In Settings, an administrator chooses what the Map tab shows: the floor plan, the 3D map, or both. With one of them there is no switch. The other one is kept, so you can bring it back

## 1.8.0, January 1, 2027

- The first look, Original, is now called Lanternbeam and works like the other looks: one screen with everything on it, the assistant you can talk to, and the tabs at the bottom. In the middle stands a photographed lighthouse. As many of its windows are lit as lights at home, it is day, night and weather as outside, and its beam shows what the assistant is doing. No creatures or ships. Calm keeps the beam still
- Your own tabs, dashboard cards, colors and links came along. A custom style that was written for a part of the old page, and not just its colors, may need another look
- The page as it was is at `/setup/`. Drawing the floor map still happens there, and the button Set up the map takes you to it. It also keeps the live picture of a camera that just saw motion on its dashboard
- Security, Devices and Insights are new in this look. Rooms is now called Devices, and old bookmarks still work

## 1.7.0, January 1, 2027

- A 3D Map tab shows your home from above at 30 or 45 degrees, in every look: as it is in Original, as a castle with towers in Wizard, as a base or a steel city in Galaxy, and in lines of light in JARVIS. Your devices stand where they are. Press one to switch it, or press a room to move in and control everything there. A room lights up while a light is on in it. Turn it with a finger or the mouse. [How to](docs/3d-map.md)
- The 3D map comes from a file that describes your home, which an AI assistant can make from photos. Administrators load it and drag the devices to their places. It is kept with the page's settings, and only people who sign in can see it

## 1.6.3, January 1, 2027

- The Calendar tab has a switch for each calendar, in its own color and in every look. Turn one off to leave its events out of the day, week and month. It changes only what that browser shows, so nobody changes it for others, and the browser remembers it. Settings still decides which calendars there are to choose from, and today on the dashboard stays complete. [How to](docs/calendar.md#use-it)

## 1.6.2, January 1, 2027

- Fixed: the map in JARVIS and Galaxy showed only the rooms that were set up. It now shows the whole floor picture, in the colors of the look, and the station goes around all of it. Rooms that are set up still light up and open
- Fixed: in Safari, that map showed the floor picture as bright gray areas instead of lines of light
- A floor picture that isn't dark on white now shows there too, such as white lines on blue
- Your own logo in the top left corner, in every look: in Settings, open Logo and choose a picture. It is for everyone who signs in, and one press brings the standard logo back. [How to](docs/customize.md#logo-and-colors)

## 1.6.1, January 1, 2027

- A fourth look, called Galaxy, with two sides. The Rebels have a hidden base among giant trees and an ice base as their home, in cream, orange and green. The Empire has a city of towers, in black steel and red light. Each side has its own names, lettering, pictures and crew. The first time you choose a side, and later you change it in Settings. [What it does](docs/galaxy.md)
- As many windows are lit as lights at home, by day too, and day, night and weather are as outside. Ships and robots visit the pages, and a flying one jumps away when you press it
- Like Wizard, Galaxy also has Sleep Number with past nights and every temperature. The custom folder can rename it or leave it out. Who had left JARVIS out keeps only Original, until they ask for Galaxy
- Settings is short: each section opens and closes when you press its name, in every look. Closed, it says in a few words what is chosen. The calendars to show, connecting a calendar, the plugs of the equipment and the doors on the map open inside their section. This browser remembers what you left open
- Wizard has more pictures: house elves, a furry book, a moon calf, and a golden ball with wings that you can catch in the Great Hall. A watchful eye, potions, old books and an owl on its perch stand where there were plain signs
- A new version shows up sooner: GitHub is asked at most every 10 minutes, where it was every 12 hours

## 1.5.2, January 1, 2027

- When a newer version is out, administrators see it next to the version number. In Settings, the i button says what is new and how to update: step by step on GitHub, or with a text to copy for an AI assistant
- Settings has a list of all versions. Choose a newer or an older one to see what would change and how to get there. Your settings and your own changes stay. A copy made before this version needs [one new file](docs/update.md#choose-a-version) to do it on GitHub
- To know this, the server part of your copy asks GitHub for the newest release, about twice a day while an administrator uses the page, or when one presses Check now. It sends nothing about your home

## 1.5.1, January 1, 2027

- The version number shows on the dashboard and at the top of Settings, in every look. Use it to check that an update reached your copy
- The calendar can also follow public calendars, such as holidays or a team's games. In Settings, choose Public calendar and paste its link (webcal or .ics). [How to](docs/calendar.md)

## 1.5.0, January 1, 2027

- An optional calendar, in every look: today on the dashboard, and a Calendar tab with any day, week or month. Press a day to open it and an event for its details. Turn it on in Settings, where you also connect Apple Calendar or Google Calendar. [How to set it up](docs/calendar.md)
- Home Assistant signs in to Apple or Google and keeps what that takes. This page only reads the events. View-only people see the calendar only if you allow it
- Fixed: in JARVIS and Wizard on an iPhone, the lower tiles of the Home & Security card could stick out of it, under the weather

## 1.4.0, January 1, 2027

- A third look, called Wizard: everything JARVIS does, on parchment in an old castle. The castle's windows light with your lights, outside it is day or night as at home, and animals walk and fly over the pages. Everyone picks Original, JARVIS or Wizard for their own browser. [What it does](docs/wizard.md)
- Wizard also has Sleep Number with past nights, and every temperature, which JARVIS leaves to Original
- The custom folder can rename Wizard or leave it out. Who had left JARVIS out keeps only Original, until they ask for Wizard

## 1.3.0, December 31, 2026

- Bambu Lab X1 Carbon, P1S and H3C have a picture on their page, in Original and in JARVIS. Its inside lights up when the printer's own light is on
- Next to it: temperatures, light, door, fans, plate, nozzle and total use, as far as the printer reports them. While a printer is off or out of reach, only what doesn't change stays
- The pictures are drawn for this project with `scripts/printers.py`, where other models can be added

## 1.2.0, December 31, 2026

- Phones can choose JARVIS too, when signing in and in Settings, with a layout that fits. Before, they always got Original. What you chose stays as it is

## 1.1.0, December 31, 2026

- A second look for tablets and computers, called JARVIS: one screen for the whole home, with an assistant you can talk or type to. Everyone picks Original or JARVIS when they sign in, and later in Settings. Original stays what everyone starts with. [What it does](docs/jarvis.md)
- In JARVIS, your map becomes a space station, drawn from the rooms you outlined in the Map tab
- The assistant is Home Assistant's own. It never unlocks or opens doors, and it asks before a command that could cut power
- The custom folder can rename JARVIS or leave it out
- The page may now use the microphone, after the browser asks you, and play spoken answers from your Home Assistant

## 1.0.0, December 31, 2026

Made in December 2026, from the private page, so that anyone can run it.

- Map tab: your floor plans with your devices on them, zooming in to each room
- Map icons in ink and parchment colors on a picture that is shown as it is, and a choice to leave out the room names
- Fixed: a room's outline on the map jumped back after it was moved or resized, because the change was never saved
- Footprints walk around on the map where a motion sensor or camera sees motion, for 5 to 30 seconds after it (Settings tab), and the device that sees it glows
- A door sensor glows and brings footprints when its door opens or closes, in its own room or in one you choose
- A light or switch shows a press at once and pulses until the device confirms it. If it never does, the page says so
- Settings tab: name, links, equipment, plugs and bed sides, without code
- Custom folder for your own logo, colors, cards and tabs, and first settings
- Weekly offer of new versions that keeps your changes
- Runs on Cloudflare, or at home with Docker or Node
- Sign-in no longer fails at random with "Home Assistant could not be reached"
- Clearer messages when a sign-in doesn't work
- Chart bars show on phones
- Guides with pictures, by hand and with Claude

## Before 1.0.0

### December 30, 2026
- Administrators choose which cameras view-only people see

### December 29, 2026
- Dashboard as the first page
- One view per room, with light colors and brightness
- Cameras play live by themselves
- Dashboard shows cameras that saw motion in the last 10 minutes
- Outside and weather temperatures in the header
- Room list grouped by floor
- Record of visits in the People tab

### December 28, 2026
- Refrigerator card
- Printer cards fit on phones while a printer is off

### December 27, 2026
- First version: rooms and devices with controls, a printers tab, and safety questions
- Sign-in on the page itself, with two-step codes
- Lights, Solar and Sleep Number tabs
- Each side of the bed named for its sleeper
- Bambu tab with printer power switches, on and off times and energy use
- Total printer power, and names for filament colors
- Pick any date and break energy down, for printers and then for solar
- Sleep history by day, week and month
- Temperature tab, then humidity
- People tab with view-only access
- The name of the person signed in
