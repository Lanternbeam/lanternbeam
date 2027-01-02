# Set it up and look after it with Claude

This is optional. [The guide by hand](setup.md) gets you the same page, and it is the shorter way to a first page. This one takes longer to set up. Afterward you can ask for changes in ordinary words, and Claude makes them, tests them and puts them online.

It uses Claude Code on the web, which works in the browser and in the Claude app. In December 2026 that needed a paid Claude plan, such as Pro.

## Who does what

| You | Claude |
|---|---|
| Make the accounts: Home Assistant, Nabu Casa, GitHub, Cloudflare, Claude | Explains each step and checks the result |
| Press the buttons that give access | Changes your copy and runs the tests |
| Paste your Nabu Casa address into Cloudflare | Connects your own web address |
| Say yes before something goes online | Puts it online, and puts the old version back if you ask |

**Never paste a password, a code or a token into a chat.** Claude doesn't need one for anything here. Put your Nabu Casa address only into Cloudflare.

## 1. Get Home Assistant ready

Do steps 1 and 2 of [the guide by hand](setup.md). You need your Nabu Casa address in step 4.

## 2. Make your copy on GitHub

1. Sign in to GitHub, or make a free account.
2. Open this project, press **Use this template, Create a new repository**, and choose **Private**.

![Drawing. 1: Use this template. 2: Create a new repository. 3: a name. 4: Private. 5: Create repository.](images/guide/gh-copy.png)

## 3. Let Claude work on your copy

1. Open [claude.ai/code](https://claude.ai/code) and sign in.
2. When it asks to connect GitHub, continue to GitHub and approve.
3. Install the **Claude GitHub App** when it is offered. Your copy is private, so this is needed. Choose **Only select repositories** and pick your copy.
4. Below the message box, choose your copy as the repository.

![Drawing. 1: Connect GitHub. 2: Only select repositories. 3: your copy. 4: choose it below the message box. 5: write what you want.](images/guide/claude-start.png)

## 4. Connect your copy to Cloudflare

You do this once. From then on, every change to your copy goes online by itself.

1. In Cloudflare, open **Workers & Pages, Create application**, choose GitHub and your copy, and press **Deploy**.
2. Open the new Worker's **Settings, Variables and Secrets**. Add a **Secret** named `HOME_ADDRESS`, paste your Nabu Casa address, and deploy.
3. Open the page's address, which ends in `.workers.dev`, and sign in with your Home Assistant name and password.

![Drawing. 1: Workers and Pages. 2: Create application. 3: Continue with GitHub. 4: your copy. 5: Deploy.](images/guide/cf-create.png)

![Drawing. 1: Settings. 2: Add, next to Variables and Secrets. 3: Secret. 4: HOME_ADDRESS. 5: your address. 6: Deploy.](images/guide/cf-secret.png)

## 5. Let Claude see Cloudflare (optional)

You need this only if you want Claude to connect your own web address or look at errors in Cloudflare. Changing the page works without it.

1. In Claude, open [Connectors](https://claude.ai/customize/connectors) and add a custom connector with the address `https://mcp.cloudflare.com/mcp`.
2. Press **Connect** and sign in to Cloudflare.
3. Choose **Minimal** on Cloudflare's permission page. Claude asks for more when a task needs it.

![Drawing. 1: plus. 2: Add custom connector. 3: a name. 4: the address. 5: Add. 6: Minimal.](images/guide/claude-connector.png)

If you have other websites in the same Cloudflare account, Claude may be able to reach those too. Name the one it may change.

## 6. Ask

Start a new session on your copy. This is a good first message:

> This is my copy of Lanternbeam. Read README.md and docs/customize.md first. Keep my changes in public/custom where possible, so new versions don't clash with them. Run the tests before you show me anything. Don't put anything online until I say yes. Never ask me for a password or token.

Then ask for what you want:

- **Your look.** "Use this picture as my logo, and make the page dark green."
- **A new tab.** "Add a tab for my garden: soil moisture, the sprinklers and the rain this week."
- **Your own address.** "Connect home.example.com to the Worker named lanternbeam. Don't touch my other sites."
- **A new version.** "Is there a new version of Lanternbeam? Tell me what is new, then update my copy and keep my changes."
- **Something is wrong.** "The Devices tab is empty. Find out why before you change anything."
- **Go back.** "Undo the last change and put the version before it online."

Claude normally gives you a pull request, which is a page that shows the change. Press **Merge** there, or tell Claude to do it. Cloudflare puts it online in a minute or two.

![Drawing. 1: Merge pull request. 2: Confirm merge.](images/guide/gh-merge.png)

## Good to know

- Claude in this setup sees your copy's files, not your home. To ask about your lights and doors, see [Ask Claude about your home](claude.md). That is a separate connection.
- Claude can also make a 3D map of your home from photos. You do that in an ordinary chat, not here, because photos and the map don't belong in your copy's files: [how to](3d-map.md).
- Your copy is private, but keep addresses and passwords out of its files anyway.
- If you made something others would like, ask: "Turn this into a contribution to Lanternbeam, without anything personal in it." See [how to contribute](../CONTRIBUTING.md).
- To end the access, remove your copy from the Claude GitHub App in GitHub's **Settings, Applications**, and remove the Cloudflare connector in Claude. Your page keeps working.
