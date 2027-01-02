# Set it up with Cloudflare

This takes about 20 minutes if Home Assistant is already running. You don't need to write code. Cloudflare's and GitHub's free plans are enough for one home.

Would you rather have Claude make the changes for you? See [Set it up and look after it with Claude](with-claude.md).

In the pictures, orange numbers show where to press, in order. Home Assistant and Lanternbeam are real screens with made-up devices. GitHub and Cloudflare are drawings, because those pages change often.

## 1. Check Home Assistant

1. If you don't have it yet, follow [Home Assistant's own installation guide](https://www.home-assistant.io/installation/).
2. Give your devices a room: **Settings, Areas, labels & zones**. Lanternbeam uses your rooms and floors.
3. Turn on two-step sign-in for every administrator: your name at the bottom left, **Security**, then **Enable** under **Multi-factor authentication modules**. Your home is reachable from the internet after the next step.

![Home Assistant settings. 1: Settings. 2: Home Assistant Link, for the next step. 3: Areas, labels and zones.](images/guide/ha-settings.png)

![Your profile in Home Assistant, Security. 1: your name. 2: Enable, next to Authenticator app.](images/guide/ha-security.png)

4. Check that your home is in the right place: **Settings, System, Home information**. The weather comes from there. Lanternbeam has no place of its own to set.

**The weather at the top.** A new Home Assistant sets up a weather report for its own location by itself. Lanternbeam shows it as **Weather**. To see your town's name instead, open the weather entity in Home Assistant and change its name to your town. **Outside** appears only if you have your own temperature sensor outdoors, in a room with a name such as Porch, Patio, Front or Backyard. If you have no weather report, add one under **Settings, Devices & services**.

## 2. Turn on remote access with Nabu Casa

1. In Home Assistant, open **Settings**, then **Home Assistant Link**. Versions before December 2026 call it **Home Assistant Cloud**.
2. Make an account or sign in, and start the trial or the subscription.
3. Turn on **Remote access**.
4. Copy the address it shows. It looks like `https://abcdef123.ui.nabu.casa`. Open it on your phone with Wi-Fi off to check that it works.

![The Nabu Casa sign-in page in Home Assistant](images/guide/ha-link.png)

![Drawing. 1: turn on Remote access. 2: copy your address.](images/guide/ha-remote.png)

Treat that address as private. Anyone who has it still needs a password, but there is no reason to share it.

## 3. Put Lanternbeam online

1. Press **Deploy to Cloudflare** in the [README](../README.md).
2. Sign in to Cloudflare, and connect GitHub when it asks. It makes a copy of this project in your GitHub account. Choose **private** if it offers that.
3. For `HOME_ADDRESS`, paste the address from step 2.
4. Press **Deploy** and wait a minute or two. Cloudflare then shows your page's address, which ends in `.workers.dev`.
5. Open it and sign in with your Home Assistant name and password.

![Drawing. 1: Deploy to Cloudflare. 2: your GitHub account. 3: your Nabu Casa address. 4: Deploy.](images/guide/cf-button.png)

![The Lanternbeam sign-in page. 1: username. 2: password. 3: Sign in.](images/guide/hb-signin.png)

**No button, or it didn't work?** On GitHub, make your own copy with **Use this template**. In Cloudflare, open **Workers & Pages, Create application**, choose GitHub and that copy, and press **Deploy**. Then open the new Worker's **Settings, Variables and Secrets**, add a **Secret** named `HOME_ADDRESS`, and deploy.

![Drawing. 1: Use this template. 2: Create a new repository. 3: a name. 4: Private. 5: Create repository.](images/guide/gh-copy.png)

![Drawing. 1: Workers and Pages. 2: Create application. 3: Continue with GitHub. 4: your copy. 5: Deploy.](images/guide/cf-create.png)

![Drawing. 1: Settings. 2: Add, next to Variables and Secrets. 3: Secret. 4: HOME_ADDRESS. 5: your address. 6: Deploy.](images/guide/cf-secret.png)

## 4. Choose what to show

Open the **Settings** tab. Only administrators see it.

- **Name** and **Links** appear at the top of the page. Press the name of a section to open it.
- **Equipment** lists Bambu Lab, Sleep Number, Enphase and a refrigerator plug. If one isn't found, **How to add it** says what Home Assistant needs first.
- Each printer can have a smart plug. Two printers on one plug can share it.
- For a bed with two sleepers, choose who has the right side.
- **Map** decides whether the Map tab shows your floor plan, your home in 3D, or both. The **i** beside each says how to make it. The guides have pictures: [floor plan](map.md), [3D](3d-map.md).
- **Calendar** is off until you want it: [how to set it up](calendar.md).
- **Logo** puts your own picture in the top left corner.

![The Settings tab. 1: Settings. 2: the name of your home. 3: a printer plug. 4: the right side of the bed.](images/guide/hb-settings.png)

In the **People** tab you can make someone view only, and choose the cameras they see.

![The People tab. 1: People. 2: View only.](images/guide/hb-people.png)

## 5. Use your own web address (optional)

If your domain is on Cloudflare: open the Worker, **Settings, Domains & Routes, Add, Custom domain**, and type the address, such as `home.example.com`.

![Drawing. 1: Settings. 2: Add, next to Domains and Routes. 3: Custom domain. 4: your address. 5: Add domain.](images/guide/cf-domain.png)

## If something is wrong

| What you see | What to do |
|---|---|
| "This page has not been linked to a home yet" | `HOME_ADDRESS` is missing. Add it under **Settings, Variables and Secrets**. |
| "The Home Assistant address saved for this page is not a Nabu Casa address" | Paste it again. It must look like `https://abcdef123.ui.nabu.casa`, not `http://homeassistant.local:8123`. |
| "Home Assistant could not be reached" | Check that Home Assistant is running and that remote access is on. Open the Nabu Casa address itself. |
| "Home Assistant does not let this account sign in from outside your home" | In Home Assistant, open **Settings, People**, choose the person and turn off **Local access only**. |
| A tab is missing | It shows once Home Assistant has the equipment and it is on in the **Settings** tab. |
| "Too many tries" | Wait a minute. |

## Remove it

In Cloudflare, open the Worker, **Settings**, and delete it. That also deletes your settings and the record of visits. Then delete your copy on GitHub.
