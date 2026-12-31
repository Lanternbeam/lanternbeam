# Run it at home, without Cloudflare

Lanternbeam also runs on any computer that is always on, such as a small server or a NAS. It still reaches Home Assistant through your Nabu Casa address, so do steps 1 and 2 of the [setup guide](setup.md) first.

## With Docker

```sh
git clone https://github.com/lanternbeam/lanternbeam
cd lanternbeam
echo 'HOME_ADDRESS=https://abcdef123.ui.nabu.casa' > .env
docker compose up -d
```

Open `http://` followed by that computer's address and `:8080`.

To take a new version: see [Get new versions](update.md), then run `docker compose up -d --build`. Your settings are in the `data` volume and stay.

## With Node

It needs Node 24 or newer and nothing else.

```sh
HOME_ADDRESS=https://abcdef123.ui.nabu.casa npm start
```

| Setting | |
|---|---|
| `HOME_ADDRESS` | Your Nabu Casa address. Required. |
| `PORT` | 8080 unless you change it. |
| `DATA` | The folder for settings and visits. `./data` unless you change it. |
| `TRUST_PROXY` | `1` when a proxy that adds HTTPS is in front. Leave it out otherwise. |

## Keep it safe

- Over plain `http://`, others on the same network could read your password. Use it only on a network you trust, or put a proxy with HTTPS in front.
- **Don't open port 8080 to the internet.** To reach the page from outside, use the Cloudflare way, or a proxy with HTTPS and `TRUST_PROXY=1`. That proxy must set `X-Forwarded-Proto` and `X-Forwarded-For`, and pass on the host name.
