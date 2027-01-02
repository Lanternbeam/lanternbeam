# Show a calendar

The calendar is optional and off until an administrator turns it on. It shows today on the dashboard, and a **Calendar** tab with a day, a week or a month. It works the same in Lanternbeam, JARVIS, Wizard and Galaxy. It only reads your events and never changes them.

![A month, with made-up data](images/calendar.png)

## 1. Turn it on

Open **Settings**, press **Calendar** to open it, and turn on **Show a calendar**. **Calendars to show** and **Connect a calendar** open below it in the same way.

## 2. Connect a calendar

You need to be an administrator. If your calendar is already in Home Assistant, skip this step.

### Apple Calendar

1. Open [account.apple.com](https://account.apple.com/) and sign in.
2. Go to **Sign-In and Security**, then **App-Specific Passwords**, and make one. Your Apple Account needs two-factor authentication for this.
3. In Settings here, choose **Apple Calendar** and enter your Apple Account email and that password. It has 16 letters, like `abcd-efgh-ijkl-mnop`.

Never enter your normal Apple password. The page refuses it.

### Google Calendar

1. On a computer, open [Google Calendar](https://calendar.google.com/) and its **Settings**.
2. On the left, choose your calendar, then **Integrate calendar**.
3. Copy **Secret address in iCal format**.
4. In Settings here, choose **Google Calendar**, give it a name and paste the address.

Anyone who has that address can read the calendar, so treat it like a password. A work or school account may not offer it.

Home Assistant fetches a calendar with an address once a day. While an administrator or another person who may control the home has the calendar open here, the page asks for it again every 15 minutes. Google itself can also take a while to put a change in that address. If you need changes sooner, connect Home Assistant's own [Google Calendar](https://www.home-assistant.io/integrations/google/) integration. It takes more steps, and its calendars can be chosen here too.

### Public calendar

For holidays, a team's games, a school or anything else that is published for everyone to follow.

1. On the calendar's page, look for **Subscribe**, **iCal** or **Add to calendar**, and copy its link. It starts with `webcal://` or ends with `.ics`. For a calendar that someone shared publicly from an iPhone or Mac, that is the link they send.
2. In Settings here, choose **Public calendar**, give it a name and paste the link.

It has to work without a sign-in and over a secure connection (https). Home Assistant fetches it as often as a Google address, see above.

## 3. Choose what to show

Each calendar Home Assistant has is a switch under **Calendars to show**. Nothing is shown until you turn one on. What you turn on is shown to everyone who signs in here and isn't view only.

- **Today on the dashboard** shows today's next events. Press it to open the whole day.
- **Also for view only people** is off at first. This is about this page: someone with a Home Assistant account can still find every calendar in Home Assistant itself.

## Use it

- **Day, Week, Month** change the view. The arrows go back and forward, and **Today** comes back.
- The colored buttons with the names of your calendars switch each one on or off. This changes only this tab in this browser, which remembers it. It changes nothing for other people or for **Today on the dashboard**. Which calendars have a button is chosen in Settings.
- Choose any date, or in the month view any month and year.
- Press a day in the week or the month to open it. Press an event to see its place and notes.

## Where your sign-in goes

What you enter goes once, over the secure connection, through this page's own server to your Home Assistant, which signs in and keeps it. The page doesn't store it or write it to a log. It keeps only your choices: which calendars to show and to whom. Events are read from Home Assistant each time and aren't kept either.

## Disconnect

In Home Assistant, open **Settings, Devices & services**, choose **CalDAV** or **Remote calendar** and delete the entry. For Apple or Google, then remove the app-specific password at Apple, or reset the secret address at Google. To only hide the calendar, turn off **Show a calendar**.

## If something is wrong

| What you see | What to do |
|---|---|
| "Apple did not accept that" | Check the email address and make a new app-specific password |
| "No calendar answered at that link" | Open the link in a browser. It should download a file. If it shows a page, look there for another link that says iCal, ICS or webcal |
| "Your Home Assistant is too old for this" | Update Home Assistant |
| "This calendar is already connected" | Turn it on under **Calendars to show** |
| "Every calendar is switched off here" | Press a calendar's name above the events |
| "Not up to date" with a calendar's name | Home Assistant can't reach it now. Look under **Settings, Devices & services** there |
