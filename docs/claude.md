# Ask Claude about your home

Lanternbeam doesn't need Claude. But Home Assistant can connect to Claude by itself, so you can ask about your home in an ordinary chat. The connection is made by Home Assistant, not by Lanternbeam.

## 1. Turn it on in Home Assistant

This needs an administrator, and remote access through Nabu Casa.

1. Open **Settings, System, AI**. Under **Model Context Protocol**, press **Enable**.
2. Press the gear next to **Main URL** and **turn on Read-only**, then **Submit**, if you only want to ask questions. It is off at first, and then Claude can also switch things, unlock doors and change settings.
3. Copy the **Main URL**. It ends in `/api/mcp`. Read-only applies only to this one, not to the individual addresses below it.

![Model Context Protocol in Home Assistant. 1: the gear, for Read-only. 2: copy the Main URL.](images/guide/ha-mcp.png)

![The options behind the gear. 1: Read-only. 2: Submit.](images/guide/ha-readonly.png)

## 2. Connect Claude

1. In Claude, on the web or in the desktop app, open **Settings, Connectors, Add custom connector**.
2. Give it a name, such as Home, and paste the Main URL.
3. Press **Connect** and sign in with your Home Assistant name and password.

After that it also works in the phone app. Free accounts can have one custom connector.

## 3. Ask

Start with these. Put your own room names in.

- Which lights are on right now?
- Is the front door locked, and when was it last opened?
- What is the temperature in each room? Which one is coldest?
- How long until my print is done, and which filament is running low?
- How much solar power did I make this week compared to last week?
- How did I sleep this week? Show my sleep score for each night.
- Which devices are not responding?
- Which plug used the most energy yesterday?
- Look at my automations. Do any of them overlap or never run?

With Read-only off, Claude can also act:

- Turn off every light downstairs.
- Set the bedroom to 68 degrees.
- Write an automation that turns on the porch light at sunset, and show it to me before you save it.

Say "show me first" when it matters. Claude asks before it uses a tool unless you chose to always allow it. For locks, garage doors and alarms, keep it asking.

## What to think about

- What Claude reads from your home becomes part of that chat. That can include sleep data and when people come and go.
- Claude has the same access as the person who signed in. To limit it, make a separate Home Assistant person for it.
- To end it, remove the connector in Claude, then delete its sign-in in Home Assistant: your name at the bottom left, **Security, Refresh tokens**.

## ChatGPT

ChatGPT can use the same Main URL, but custom connections depend on your plan. In December 2026, OpenAI's help page listed them for Business, Enterprise and Edu, on the web. Look for **Settings, Apps** or **Connectors**, and check [OpenAI's help page](https://help.openai.com/en/articles/12584461) for what your plan has now.
