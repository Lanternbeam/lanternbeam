# Why I built this

I wanted my own dashboard for my home: one I could open anywhere, and set up the way I wanted. When I add a device and give it a room, it should show up in that room by itself. And I wanted to see the details of my home in one simple place.

I also wanted to build it with Claude. I described what the dashboard and each tab should look like, and Claude wrote the code. When something wasn't right, I said so, often with a picture from my phone, and it was changed.

It has the things that make my home different from someone else's: solar panels, Bambu Lab 3D printers, cameras, and smart plugs that do more than turn on and off.

## Most of the work happens in Home Assistant

The real setup is in [Home Assistant](https://www.home-assistant.io/). That is where devices are added, rooms are made and automations run. My app lets me choose how it is all displayed, and find it easily.

In my home, Home Assistant looks after:

- A large set of Hue lights, and light switches
- Smart plugs and power adapters
- Temperature and humidity sensors
- Motion detectors
- Door and window sensors
- Cameras, solar panels, 3D printers and a smart bed

I've also built automations that act when something happens. One turns every light in the house on or off from a single switch by the door. Another watches the refrigerator: if its plug goes off, it turns the plug back on and alerts my phone.

## Make it yours

I want other people to change this dashboard to fit their own home. You can do that by hand, but in my opinion Claude does the best job of it. Describe what you want to see, and let it write the code. [Set it up with Claude](with-claude.md) shows how.

I'll keep releasing new features. You decide when to take them, and [your own changes stay](update.md).

See [what has been built](features.md) and [when it was added](../CHANGELOG.md).
