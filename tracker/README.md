# Life Tracker · a daily check-in that comes to you

*Part of [Make Your Own University](../README.md). Use it on its own, or pair it with the [University app](../university/).*

A habit and wellbeing tracker built entirely in Google Workspace. Every evening an email arrives with a one-tap link to a short Google Form. Your answers land in a Google Sheet, which turns them into a dashboard of streaks, weekly targets, mood trends and a week-at-a-glance view. One Apps Script file sets the whole thing up and keeps it running.

<p align="center"><img src="docs/reminder-email.png" alt="The evening reminder email: 'Day 21 of 74' with a progress bar and a Complete Today's Check-In button" width="480"></p>

## Why I built it

I'd tried bullet journals and habit apps before, and they always fizzled out for the same reasons. I had to remember to open them. One missed day looked like failure. And I couldn't see whether my habits and my mood were connected.

So I set myself some rules: the system had to come to me, take under two minutes a day, never count a day I didn't log as a "no", and be easy to change without touching the code. I ran it as a 74-day challenge, used each stage for a few days, and changed the rules whenever real life didn't fit them.

## What it does

- **Evening reminder email** between 8 and 9pm, but only if you haven't checked in yet. It shows your day number and a progress bar, and opens the form with today's date already filled in. If you missed yesterday, there's a "Log yesterday" link. One gentle follow-up at about 9:30pm, then nothing.
- **A 90-second Google Form:** movement, daily habits, a "from my plan" tick list, mood, energy and satisfaction (1–5), a gratitude line and notes. On Sundays it opens a short weekly review with a few numbers and "biggest win / what got in my way / #1 priority".
- **🏠 Dashboard tab:** "Day X of 74", 16 tiles (commitment rate, streaks, workouts against target, average mood and more), 6 charts and a habits table with current and best streaks and an "on pace" check.
- **📅 Week tab:** a week picker, a Monday–Sunday habit grid (✓ / ✗ / – not logged), mood sparklines, and that week's journal and Sunday review.
- **✏️ Fill-ins tab:** did something but forgot to log it? Add a row (one day or a date range) and it counts, streaks included.
- **Honest numbers:** a day you didn't log shows as "not logged", never "failed", and stays out of your rates.
- **Weekly targets, not fixed days:** bigger commitments (a side project, creative time, rest) count whichever day they happen.
- **Settings in the sheet:** add or retire a habit, change a target, or move the reminder time in a table. No code needed.

## Built with

| Tool | What it does here |
|---|---|
| **Google Apps Script** (JavaScript) | Builds the form, sheet and dashboard; sends the emails on a timer |
| **Google Forms** | The daily check-in |
| **Google Sheets** | Formulas do the maths: `ARRAYFORMULA`, `SCAN`/`LAMBDA` for streaks, `LET`, `XLOOKUP`, `SPARKLINE`, charts and conditional formatting |
| **Gmail** (via `MailApp`) | The reminder emails |
| **Claude** | I designed the system, the rules and the look, and worked with Claude to write the code and formulas, testing each stage before adding the next |

## Set it up yourself (about 10 minutes)

You need a Google account. Everything stays in your own Google Drive.

1. **Create the script.** Go to [script.google.com](https://script.google.com), click **New project**, and name it "Life Tracker".
2. **Paste the code.** Replace everything in `Code.gs` with the contents of [`Code.gs`](Code.gs) from this repo. (Optional: in Project Settings, tick "Show appsscript.json" and paste in [`appsscript.json`](appsscript.json), then set your own time zone.)
3. **Make it yours.** At the top of `Code.gs`, edit:
   - `CONFIG`: your name, challenge name, start and end dates, and time zone
   - `DAILY_TICKS` and `PLAN_TICKS`: the habits and commitments you want on the form
   - `ITEMS`: one row per habit. Its keyword must appear in the matching form option.
4. **Run `setupTracker`.** Choose it from the function menu and click **Run**. Google will ask you to authorise access to Forms, Sheets, Drive and Gmail. That's your own script acting on your own account. It creates a "Life Tracker" folder with the form and spreadsheet, then prints your links in the execution log.
5. **Run `installReminders`** to switch on the evening emails.
6. **Try it out (optional).** Run `generateTestData` to fill the sheet with 28 made-up days and preview the dashboard, then run `clearTestData` to remove them.

**Changing things later:** to add a habit, add a tick option to the form, then fill the next empty slot in the **Settings** tab with a keyword from that option and tick **Active**. If you change the reminder hours in Settings, run `installReminders` again. `buildDashboard` safely rebuilds the dashboard and Week tabs at any time without touching your answers.

## Line it up with your University term

One quarter of tracking equals one University term. The app's terms are **13 weeks** long by default, so:

- Set `CONFIG.startDate` to the **first day of your term** (the start date you chose when you enrolled in the app).
- Set `CONFIG.endDate` to **13 weeks later, minus one day**. For a term starting Monday 4 January 2027, that's Sunday 4 April 2027 (91 days).
- Change `challengeName` to something that matches, such as "Term 1".

If you've already run `setupTracker`, change the two dates in the **Settings** tab instead, then run `buildDashboard`.

## Show your tracker's numbers in the University app (optional)

The tracker builds a small **📡 Feed** tab with counts only: the day number, days logged this week, and current streaks for the habits listed in `FEED_STREAKS`. No journal text, ratings or notes ever go in it.

1. In the tracker spreadsheet: **File → Share → Publish to web**.
2. Under **Link**, choose the **📡 Feed** tab only (not "Entire document") and **Comma-separated values (.csv)**. Click **Publish** and copy the link.
3. Paste the link into `trackerFeed.url` in the University's [`config.js`](../university/config.js).

The Today screen then shows a line like *"From your tracker: Day 21 of 91 · 5 of 7 days logged · Language streak 12"*.

> **Only ever publish the 📡 Feed tab.** Anyone with a published link can read that tab, so never publish the entire spreadsheet.

## Privacy

There are no API keys and no outside services. The script only touches the files it creates in your own Drive, and the emails go to your own address. The habits in this repo are sample ones. Swap in your own. If you publish the 📡 Feed tab, only those few counts are visible to anyone with the link.

---

Designed and built by **Charlotte Gray** · [github.com/charlottegray17](https://github.com/charlottegray17) · [shesupandaway.com](https://shesupandaway.com)
