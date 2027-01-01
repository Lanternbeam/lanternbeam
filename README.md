# Lanternbeam

A simple, private home page for [Home Assistant](https://www.home-assistant.io/). You sign in with your Home Assistant name and password and see your rooms, lights, temperatures and cameras, on a phone or a computer.

![The dashboard, with made-up data](docs/images/dash.png)

**It also has tabs for**, when Home Assistant has them:

- **Bambu Lab printers:** progress, filament, temperatures, power and energy
- **Enphase solar:** power now, energy by day, week, month and year
- **Sleep Number beds:** both sides, presets and past nights
- **A refrigerator on a smart plug:** whether it has power

You choose what to show in the Settings tab. No code is needed.

**It comes in four looks.** Original is simple and works on every screen. JARVIS has everything on one screen and an assistant you can talk to, and is at its best on a tablet or computer. Wizard does the same in an old castle whose windows light with your lights. Galaxy takes it to the stars, on a pale or a dark side. Everyone picks their own. [See JARVIS](docs/jarvis.md), [see Wizard](docs/wizard.md), [see Galaxy](docs/galaxy.md)

**It is private.** Your browser talks straight to Home Assistant through Nabu Casa. Your password is passed on to Home Assistant and never kept. The page itself keeps only your settings and a record of visits that administrators can see.

## Why I built this

I wanted my own dashboard that I could open anywhere and set up the way I wanted, with every device in its room. I described it, and Claude wrote the code. Home Assistant does the real work, and this page is how I choose to see it. Make it your own: in my opinion, Claude does the best job of that. [The whole story](docs/why.md)

## What you need

- Home Assistant with [Home Assistant Link](https://www.nabucasa.com/) from Nabu Casa (called Home Assistant Cloud before December 2026). It is a paid subscription with a trial.
- A free [Cloudflare](https://dash.cloudflare.com/sign-up) account and a free [GitHub](https://github.com/signup) account. Or a computer at home that runs Docker.

## Start

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/lanternbeam/lanternbeam)

The button makes a copy in your own GitHub account and puts it online. It asks for one thing: your Nabu Casa address.

| Guide | |
|---|---|
| [Set it up](docs/setup.md) | Step by step, with Cloudflare |
| [Set it up with Claude](docs/with-claude.md) | Optional: Claude makes the changes and puts them online |
| [Run it at home](docs/docker.md) | With Docker or Node, without Cloudflare |
| [Ask Claude about your home](docs/claude.md) | Connect Claude or ChatGPT to Home Assistant |
| [Put your home on a map](docs/map.md) | Your floor plans with your devices on them |
| [Show a calendar](docs/calendar.md) | Apple, Google or another calendar, today and by day, week or month |
| [JARVIS, the second look](docs/jarvis.md) | Everything on one screen, with an assistant |
| [Wizard, the third look](docs/wizard.md) | The same in an old castle |
| [Galaxy, the fourth look](docs/galaxy.md) | The same among the stars, in two sides |
| [Make it your own](docs/customize.md) | Your logo, colors, tabs and cards |
| [Get new versions](docs/update.md) | And keep everything you changed |
| [What has been built](docs/features.md) | Every feature, and the [version log](CHANGELOG.md) |
| [Help build it](CONTRIBUTING.md) | Ideas, fixes and new equipment |

## Good to know

- Solar works with Enphase, and the printer tab with Bambu Lab. Other brands show up as ordinary devices in their rooms.
- Hiding a camera from view-only people works on this page only. Home Assistant itself still shows it to anyone who can sign in there.
- View-only access is a real limit made in Home Assistant, so it applies everywhere.

[MIT license](LICENSE). See also the [third-party notices](THIRD-PARTY-NOTICES.md). Not made or endorsed by Home Assistant, Nabu Casa or any brand named here.
