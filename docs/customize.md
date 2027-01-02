# Make it your own

There are three levels. The first two always survive updates.

| | What | Survives updates |
|---|---|---|
| 1 | The **Settings** tab: name, logo, links, equipment, calendar and maps | Always. It isn't in the code at all. |
| 2 | The folder **`public/custom`**: logo, colors, your own tabs and cards | Always. Updates never touch this folder. |
| 3 | Changes to any other file | Kept, unless a new version changed the same lines. Then you are asked, and nothing is overwritten. |

So put your work in `public/custom` whenever you can. If it would be useful to everyone, [offer it to the project](../CONTRIBUTING.md) instead, and you never have to carry it yourself.

You can edit these files on GitHub in the browser: open the file and press the pencil. Cloudflare puts the change online a minute or two after you save it. With Docker, run `docker compose up -d --build`.

## Logo and colors

- **Logo:** in **Settings**, open **Logo** and press **Choose a picture**. A PNG, JPEG or SVG works, and one with a see-through background looks best. Only people who signed in see it, so the sign-in page and the small picture on the browser tab keep `logo.svg`.
- To change those too, replace `logo.svg` in this folder with your own, under the same name. Anyone who knows your page's address can see that one. A logo chosen in Settings goes before it.
- Put your styles in `custom.css`. It loads last, so it wins:

```css
:root { --teal: #ff8fb1; --navy: #14101c; --panel: #221a2e; --lamp: #ffc46b; }
```

## Your own tab

In `custom.js`:

```js
export const tabs = [{
  id: 'garden',
  name: 'Garden',
  draw: home => [
    home.el('h1', { textContent: 'Garden' }),
    home.panel('Sprinklers', home.device('switch.front_sprinkler', 'switch.back_sprinkler')),
    home.panel('Soil', home.reading('sensor.soil_moisture')),
  ],
}]
```

## Your own dashboard card

```js
export const cards = [
  home => home.panel('Mailbox', home.reading('binary_sensor.mailbox')),
]
```

## What the Settings tab begins with

Usually you just use the Settings tab. If you want the name and links in your code instead, for example for several copies, put them here. They count until something is saved in the Settings tab.

```js
export const start = { name: 'The Cottage', links: [{ name: 'Router', url: 'https://router.example.com/' }] }
```

## The second look

[JARVIS](jarvis.md) shows your logo. You can give it another name, or leave it out:

```js
export const command = { name: 'Bridge' }
```

```js
export const command = false
```

## The third look

[Wizard](wizard.md) works the same way:

```js
export const wizard = { name: 'The Keep' }
```

```js
export const wizard = false
```

If JARVIS is left out and you don't mention Wizard, both are left out and everyone gets Lanternbeam. To have Wizard without JARVIS, give it a name as above.

## The fourth look

[Galaxy](galaxy.md) too:

```js
export const galaxy = { name: 'Outer Space' }
```

```js
export const galaxy = false
```

If JARVIS is left out and you don't mention Galaxy, it is left out as well.

Your own tabs, cards and colors are for Lanternbeam, the first look. JARVIS, Wizard and Galaxy don't show them.

## What `home` offers

These stay the same from version to version.

| | |
|---|---|
| `home.panel(title, ...parts)` | A box with a heading |
| `home.device(...ids)` | Devices with their controls. View-only people see them without. |
| `home.reading(...ids)` | Values without controls |
| `home.el(tag, properties, ...parts)` | Any HTML element. Use `textContent` for text. |
| `home.states()` | Everything Home Assistant reports now, by entity id |
| `home.registry()` | Its areas, devices and entities |
| `home.live(() => { ... })` | Runs now and after every change |
| `home.call(id, 'light.turn_on', { brightness_pct: 40 })` | Runs an action |
| `home.controls()` | Whether this person may control things |

A mistake in your code shows a message on that tab. The rest of the page keeps working. The page can load only its own files and your Home Assistant, so scripts and pictures from other sites are blocked.

**With Claude:** open your copy in [Claude Code](https://claude.ai/code) and ask, for example, "Add a Garden tab with my sprinklers. Only change files in public/custom."
