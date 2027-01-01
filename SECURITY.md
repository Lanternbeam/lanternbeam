# Security

**Please don't open a public issue for a security problem.** Report it privately: on GitHub, open **Security, Report a vulnerability**. Fixes are made for the newest version.

## How it is built

- Your browser talks to Home Assistant directly through your Nabu Casa address. The page may load only its own files and that address.
- The server part passes your name and password to Home Assistant when you sign in. It doesn't keep or log them. The sign-in that comes back stays in your browser until you sign out.
- Sign-in tries are limited for each visitor and each name.
- It keeps your settings, and for 90 days who visited and what they opened. Only administrators can read that record. It doesn't keep what people do with devices.
- When an administrator opens the page, at most every 10 minutes, or when one presses **Check now**, the server part asks GitHub for the newest release of Lanternbeam. It sends nothing about your home. Your browser never contacts GitHub, unless you open a link.
- Home Assistant decides what each person may do. View only is set there. Hiding a camera is the exception: it works on this page only.

## What you should do

- Turn on two-step sign-in in Home Assistant.
- Keep Home Assistant and Lanternbeam up to date.
- Keep `HOME_ADDRESS` a secret in Cloudflare, or in `.env`. Never commit it.
