# For maintainers: publish a new version

1. A change is built and tried in the maintainer's private workshop first: on a test page, then on the maintainer's own live page. Contributions take the same road. Personal things such as a logo, a name, links or a floor plan stay in the maintainer's own copy.
2. What works there comes here as one pull request for each version. Others only ever get releases.
3. That version already has these: raise the version in `package.json` and `public/settings.js`, see [Which number to raise](#which-number-to-raise). A test checks that they match. Write what is new at the top of `CHANGELOG.md`, and add new features to `docs/features.md`.
4. Run **Actions, Publish a version**. It tests everything, tags it and writes the release with that version's part of `CHANGELOG.md`. Every copy offers it to its owner within a week.

To see the notice of a new version as an older copy shows it, sign in and open the page with `?as=1.5.0` at the end of its address. For the setup page, use `/setup/?as=1.5.0`, for JARVIS, `/command/?as=1.5.0`, for Wizard, `/wizard/?as=1.5.0`, and for Galaxy, `/galaxy/?as=1.5.0`.

## Which number to raise

| Number | When | Example |
|---|---|---|
| Third, 1.5.**1** | Fixes and small additions | Public calendars next to Apple and Google |
| Second, 1.**6**.0 | A big new feature | A new look or a new tab |
| First, **2**.0.0 | People must redo part of their setup | |

## Promises to people who changed their copy

- Never change `public/custom` after version 1.0.0. New examples go in `docs/customize.md`.
- Don't rename or remove anything `home` offers in `public/custom.js`.
- A new setting needs a default in `public/settings.js`, and `src/settings.mjs` must accept settings that were saved without it.
- Avoid moving code around without a reason, because that is what makes updates clash with people's own changes.
