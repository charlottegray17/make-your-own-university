/*
 * Make Your Own University · optional settings
 * ------------------------------------------------------------
 * You don't need to touch this file. Everything can be set up in the app itself
 * (the Enrolment screen, then Settings). These are only defaults for people
 * who host their own copy.
 */
window.MYU_CONFIG = {
  // Open with the demo student when nobody has enrolled yet on this device.
  // Leave true for a public demo link; set to false to go straight to Enrolment.
  openInDemo: true,

  // Optional: live numbers from your Life Tracker (off by default; see ../tracker/).
  // In the tracker's Google Sheet: File → Share → Publish to web → choose ONLY the "📡 Feed" tab →
  // "Comma-separated values (.csv)" → Publish, then paste the link below. The Feed tab holds counts only
  // (day number, days logged this week, streaks). Never publish the whole spreadsheet.
  trackerFeed: {
    url: '',                     // try 'sample-feed.csv' to preview it, or e.g. 'https://docs.google.com/spreadsheets/d/e/YOUR-PUBLISHED-ID/pub?gid=YOUR-GID&single=true&output=csv'
    label: 'From your tracker',  // shown on the Today screen
    streaks: ['Language'],       // which streaks from the Feed tab to show (names from the tracker's ITEMS)
  },

  // Optional: show a note on the Today screen that the tracker's evening reminder email is on.
  checkinEmail: { enabled: false, time: '8pm' },
};
