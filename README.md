# Make Your Own University

**Run your year like a university: plan it, track it, and watch your transcript grow.**

<p align="center"><img src="docs/demo.gif" alt="A tour of the app: the Today screen with the term bar and a line of live numbers from the tracker, ticking off a task, the Syllabus, My week, the Transcript, the Vision board, then dark mode" width="900"></p>

**[▶ Try the live demo](https://charlottegray17.github.io/make-your-own-university/)**. It opens with a demo student, Alex Rivera, so you can click around straight away. Nothing is sent anywhere.

## Choose your path

Two halves that work on their own or together. Take whichever you need.

| If you want… | Grab | What it is |
|---|---|---|
| A habit tracker for a quarter or semester | [`tracker/`](tracker/) · [download tracker.zip](https://github.com/charlottegray17/make-your-own-university/releases/latest/download/tracker.zip) | A Google Forms + Sheets + Apps Script daily check-in, with evening reminder emails and a dashboard that builds itself. Copy one script into your Google account. |
| The whole year | [`university/`](university/) · [download university.zip](https://github.com/charlottegray17/make-your-own-university/releases/latest/download/university.zip) | The planner app, in one HTML file. Pairs with the tracker. |

**Using both?** Set the tracker's start and end dates to match your University term (13 weeks by default), so one quarter of tracking equals one term. Then publish the tracker's small 📡 Feed tab and the app's Today screen shows a live line like *"From your tracker: Day 21 of 91 · 5 of 7 days logged · Language streak 12"*. Steps are in the [tracker README](tracker/README.md#show-your-trackers-numbers-in-the-university-app-optional).

## The brief

The idea came from a wave of TikTok videos about running your life like a school syllabus. I loved it, and decided to build my own version to plan 2027. I wanted to plan my year the way a good university plans a degree: a few clear focuses each term, a syllabus that breaks them into weekly steps, and an honest record of what I actually did. Every app I tried was either a to-do list with no bigger picture or a goal tracker that needed constant upkeep, and habit apps fizzled out because I had to remember to open them.

So I set some rules. Planning should feel like enrolling, not filling in a spreadsheet. Tracking had to come to me, take under two minutes a day, and never count a day I didn't log as a failure. And anyone should be able to make it their own without touching code.

## My role

I designed the system and directed the build. I set the concept (terms, Majors, Minors, a transcript), the rules for what counts, the screens and the look, and I tested every stage in my own life before adding the next. I worked with Claude to write the code and the spreadsheet formulas.

## How it works

```
 University app (browser)                 Life Tracker (your Google account)
 ─────────────────────────                ──────────────────────────────────
 Enrol → Major + 2 Minors                 8pm reminder email (only if you haven't logged)
 Syllabus → weekly tasks                         │ one tap
 Tick, check in, journal                  Google Form, 90 seconds
 Transcript grows                                │
 Saved in your browser only               Google Sheet: Days → Calc → 🏠 Dashboard, 📅 Week
          ▲                                      │
          └──────── published CSV ◀──── 📡 Feed tab (counts only, optional)
```

- **The University app** is a single HTML file with no frameworks and no build step. Everything is saved in your browser, with Export / Import (JSON) for backups. Features: enrolment with an auto-generated crest, a Today screen with the 13-week term bar, a Syllabus with a route of steps, a mood strip, a journal, a transcript with a kind grade per pillar, a library of links, a vision board, light and dark mode, and an "Extenuating Circumstances" switch for hard weeks.
- **The Life Tracker** is about 1,300 lines of Google Apps Script. One function (`setupTracker`) builds the form, the spreadsheet and the dashboard in your Drive. The maths lives in formulas (`ARRAYFORMULA`, `SCAN`/`LAMBDA` for streaks, `LET`, `XLOOKUP`, `SPARKLINE`), so you can change habits and targets in a Settings tab without touching code.
- **The connection** is deliberately thin. The tracker writes a few counts to a 📡 Feed tab, you publish only that tab, and the app reads it as CSV. No journal text, ratings or notes ever leave your sheet, and there are no API keys.

| Enrolment | Syllabus | On a phone |
|---|---|---|
| ![Enrolment form with a crest preview](university/assets/enrol.png) | ![Syllabus with the route of steps and this week's tasks](university/assets/syllabus.png) | ![The Today screen on a phone](university/assets/mobile.png) |

| Transcript | Vision board | The tracker's evening email |
|---|---|---|
| ![Transcript with stats and grades by pillar](university/assets/transcript.png) | ![Vision board with sticky notes and goal cards](university/assets/vision.png) | ![The evening reminder email: Day 21 of 74 with a progress bar](tracker/docs/reminder-email.png) |

## Problems I solved along the way

- **A missed day looked like a failure.** Unlogged days now show as "not logged" and stay out of every rate, so one quiet day doesn't wreck the numbers.
- **Late-night check-ins landed on the wrong day.** A "day cutoff hour" setting counts anything before 4am as the previous day.
- **I did things but forgot to log them.** The ✏️ Fill-ins tab lets you add a habit for a day or a date range afterwards, and streaks recalculate.
- **Fixed days didn't fit real life.** Bigger commitments count against a weekly target, whichever day they happen.
- **Two check-in systems did the same job.** The app used to ship its own check-in script. I removed it and pointed the app at the tracker instead, so there's one system and one source of truth.

## What I learned

- Design the rules before the screens. Deciding what counts (and what doesn't) mattered more than any feature.
- Test each stage in real life for a few days before building the next one. Most of the fixes above came from living with it, not from planning.
- Keep private things private by design. The app never leaves your browser, and the tracker only ever shares counts.

## Built with

HTML, CSS and JavaScript · localStorage · Google Apps Script · Google Forms · Google Sheets · Gmail (`MailApp`) · Claude · Fonts: DM Serif Display, DM Sans and Caveat

## Credit and licence

Designed & built by [Charlotte Gray](https://github.com/charlottegray17), with Claude.

Free to use and remix under the [MIT licence](LICENSE). If you build your own, I'd love to see it.
