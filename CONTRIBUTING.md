# Help build Lanternbeam

Everyone is welcome, with or without code.

- **Something is wrong, or you have an idea:** [open an issue](https://github.com/lanternbeam/lanternbeam/issues/new/choose).
- **You have equipment that isn't supported:** say which Home Assistant integration it uses, and whether you can test.
- **You want to build something:** for anything bigger than a small fix, open an issue first so the work isn't done twice.

Please never post your Nabu Casa address, passwords, tokens, or pictures of a real home. Security problems go through [a private report](SECURITY.md).

## Make a change

1. Press **Fork** on GitHub and make a branch.
2. Make the change and add a test for it. There is no build step and nothing to install: it is plain JavaScript, with Node 24 for the tests.
3. Run `npm test`.
4. Open a pull request. The tests run by themselves, and a maintainer reads every change before it goes in.

To see it with your own home, put your address in a file named `.env` as `HOME_ADDRESS=...` and run `docker compose up --build`. Git ignores that file.

## Where things are

| | |
|---|---|
| `public/app.js`, `public/setup/` | The setup page, where the floor map is drawn. Until 1.8.0 it was the first look |
| `public/model.js` and the files next to it | Turn Home Assistant's data into what is shown. No page access, so they are easy to test. |
| `public/settings.js` | The equipment list for the Settings tab |
| `public/folds.js` | The sections in Settings and the rooms on the Lights page that open and close, for every look |
| `public/lights.js`, `public/lightorder.js`, `public/lightsview.js`, `public/lights.css` | The Lights page for every look: which lights are in which room, each person's own order, and drawing it. Also a room's lights and scenes on the Devices page, and the dashboard's switch for the whole house. Home Assistant keeps the order with the person's account |
| `public/widgets.js`, `public/layouts.js`, `public/arrange.js`, `public/arrange.css`, `public/keep.js` | The widgets of the dashboard for every look: the list, where each stands, which arrangement counts in this look and at this hour, and placing them in Settings. Home Assistant keeps the places with the person's account. To add one, put it in `WIDGETS` in `public/widgets.js` and draw it in `public/command/widgets.js` |
| `public/ownwidgets.js`, `public/makewidget.js`, `public/command/own.js` | Widgets that people add themselves: what they may hold and the text for Claude, the box in Settings, and drawing them |
| `public/map.js`, `public/mapview.js` | The floor plan in the Map tab: what belongs on it, and drawing it |
| `public/stay.js`, `public/stay.css` | Keep the title of a page and its Close button in place while it scrolls, for every look |
| `public/camera.js`, `public/camturns.js` | A camera's live view, and whose turn it is to start one, because Google limits Nest cameras. Every look shares the count |
| `public/maps.js` | Which maps the Map tab shows, the floor plan, the 3D map or both |
| `public/maphelp.js`, `public/maphelpview.js` | What the i buttons beside Floor plan and 3D map say, for every look, and the text for Claude. Keep them the same as `docs/map.md` and `docs/3d-map.md` |
| `public/house3d.js`, `public/house3dview.js`, `public/house3dscene.js`, `public/house3d.css` | The 3D map in the Map tab: where devices stand, the page, and the drawing with a dress for every look. `src/house.mjs` checks the file. When its format changes, change the text in `public/maphelp.js` and the tables in `docs/3d-map.md` too. `public/vendor/three` is only loaded when the tab is opened |
| `public/calendar.js`, `public/calview.js`, `public/calendar.css` | The calendar: what falls on which day, and drawing it for every look. `src/calendar.mjs` connects one through Home Assistant and must never keep or log a sign-in |
| `public/logo.js`, `public/logoview.js` | The logo chosen in Settings, for every look. `src/logo.mjs` checks it |
| `public/updates.js`, `public/updateview.js`, `public/updates.css` | The notice of a newer version, for every look. `src/updates.mjs` asks GitHub for it |
| `public/look.js`, `public/command/` | The choice of look, and the page that all looks share. It uses the same files that work things out, so equipment found for one is there for both. |
| `public/command/skin.js`, `public/lantern/`, `public/wizard/`, `public/galaxy/` | What only looks different in Lanternbeam, JARVIS, Wizard or Galaxy: names, drawings, colors, creatures. Lanternbeam and Galaxy also use `scene.js` and `creatures.js` of Wizard. Look at all four, and at both sides of Galaxy, after a change in `public/command/` |
| `tests/practice/home.mjs` | A made-up home for tests |
| `public/printerpic.js` | A printer's picture in every look: which lights it shows and the moving print head |
| `scripts/printers.py` | Draws the printer pictures in `public/printers/`, one for each way the lights can be on, with the print head apart so it can move. Add a model there and to `PICTURES` in `public/model.js`. No maker's photos |
| `src/` | The small server part: sign-in, settings, visits, the map |
| `server.mjs` | Runs the same thing without Cloudflare |

**To add equipment:** write a file like `public/solar.js` that finds it in Home Assistant's data, add it to `INTEGRATIONS` in `public/settings.js`, and give it a tab in `public/command/app.js`. It must stay hidden when Home Assistant doesn't have it.

## What fits

- It works for any home. Nothing may assume certain rooms, names or devices.
- It adds no trackers, no outside scripts and no packages, unless there is a very good reason.
- Anything that opens, unlocks or cuts power asks first.
- It works on a phone, and with a keyboard.
- Words on the page are plain and short.

Be kind. Contributions are shared under the [MIT license](LICENSE).
