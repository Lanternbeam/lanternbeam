# Working on Lanternbeam with Claude

Read `CONTRIBUTING.md` first: it says where things are and what fits. If there is a `workshop/` folder, this is the maintainer's workshop, so also read `workshop/README.md` before you change or publish anything.

- Plain JavaScript, no build step and no packages. Node 24 runs the tests: `npm test`.
- Files in `public/` can be opened by anyone without signing in. Keep nothing about a real home there: no address, floor plan, name or device. What belongs to a home is kept by `src/activity.mjs` and read through `src/worker.mjs`, which checks the sign-in.
- Logic goes in files without page access, such as `public/map.js`, with a test. `public/command/app.js` draws.
- `public/_headers` allows no inline scripts or styles and no outside addresses. Don't loosen it without a reason you can write down.
- Test with a practice Home Assistant and made-up data, also as a view-only person and on a phone-sized screen.
- Every new part goes in `docs/features.md` and `CHANGELOG.md`. Follow the promises in `docs/releasing.md`, so people's own changes survive an update.
