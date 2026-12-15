/**
 * ============================================================
 *  LIFE TRACKER · a daily check-in that comes to you
 *  Google Forms + Google Sheets + Apps Script
 * ============================================================
 *  How to use it (full steps in the README):
 *   1. Edit CONFIG, DAILY_TICKS, PLAN_TICKS and ITEMS below to suit you.
 *   2. Run setupTracker once. It creates the form, the spreadsheet and the dashboard
 *      in a new Drive folder, then prints your links in the execution log.
 *   3. Run installReminders once to switch on the evening emails.
 *
 *  Other functions you can run:
 *   buildDashboard   – rebuilds the 🏠 dashboard and 📅 Week tabs (safe to re-run, never touches your data)
 *   generateTestData – adds 28 fake days so you can preview the dashboard
 *   clearTestData    – removes the fake days again (always do this afterwards!)
 *   sendTestEmail    – sends you a reminder email now
 *   installReminders – re-run if you change the reminder hours in Settings
 *   showLinks        – prints your links again
 *
 *  Pairing with Make Your Own University (optional):
 *   The 📡 Feed tab holds a few counts only (day number, days logged this week,
 *   current streaks). Publish just that tab to the web as CSV and paste the link
 *   into the app's config.js (trackerFeed.url). No journal text, ratings or notes.
 * ============================================================
 */

const CONFIG = {
  name: 'YOUR NAME',                      // used in the reminder email
  challengeName: '74 Days in Motion',     // shown on the dashboard and in emails
  startDate: new Date(2027, 0, 1, 12),    // 1 Jan 2027 (JavaScript months start at 0)
  endDate: new Date(2027, 2, 15, 12),     // 15 Mar 2027 (74 days)
  wordGoal: 50000,                        // goal for the optional writing project
  folderName: 'Life Tracker',
  tz: 'Europe/London',                    // your time zone
  rows: 2000,                             // ~5 years of days; can be extended later
};

const DAY_Q = 'Today is…';
const PLAN_Q = 'From my plan: tick what you did';
const DAILY_Q = 'Every day: tick what you did';
const MOVE_Q = 'Did I intentionally move my body today?';
const SLOTS = 30;

// Habits whose current streak goes on the 📡 Feed tab (names from ITEMS, daily habits only).
const FEED_STREAKS = ['Language', 'Moved my body', 'Reading'];

// ---------- Form wording ----------
const MOVE = ['💪 Workout (gym, a class, a run…)', '🚶 Lighter movement (walk, stretch, yoga)', '🛋️ Rest day'];

// Ticked every day if done. Each one needs a matching row in ITEMS (its keyword must appear in the text).
const DAILY_TICKS = [
  '🌳 Went outside',
  '💧 Drank enough water',
  '🥗 Ate in a way that supported my goals',
  '📵 Had a screen-free hour',
  '🗣️ Practised a language',
  '📖 Read for 10 minutes',
  '📥 Cleared my messages/inbox',
  '🚀 Moved a big goal forward',
];

// Bigger commitments: tick them whichever day they happen; they count against a weekly target.
const PLAN_TICKS = [
  '💻 Side project work (planning, building or content)',
  '🎨 Spent intentional time creating something',
  '✍️ Worked on my writing project',
  '🎓 Did a learning activity (a class, course or new skill)',
  '🛋️ Protected time for rest/enjoyment',
  '🎉 Did something enjoyable/social/interesting',
  '🗓️ Weekly reset & planned next week',
  '🧺 Decluttered one zone',
  '🗂️ Life admin hour',
];

const RATINGS = {
  mood:   ['1 – Rough', '2 – Low', '3 – Okay', '4 – Good', '5 – Great'],
  energy: ['1 – Running on empty', '2 – Tired', '3 – Steady', '4 – Energised', '5 – Buzzing'],
  sat:    ['1 – Wasted day', '2 – Meh', '3 – Fine', '4 – Good day', '5 – Brilliant day'],
};

// Sunday review questions (exact titles; the Clean tab finds answers by these titles)
const SUN = {
  words:    'Writing project: total word count so far',
  social:   'Current social media follower count',
  books:    'How many books did I finish this week?',
  events:   'How many events or classes did I go to this week?',
  practice: 'How many skill practice sessions did I do this week?',
  pages:    'How many pages did I read this week?',
  win:      'What was my biggest win this week?',
  obstacle: 'What got in my way this week?',
  priority: 'What is my #1 priority next week?',
};

// ---------- What the sheet tracks ----------
// [name, group, keyword (found in the ticked text), days, months, emoji, weekly target]
// days: Daily | Any (counted whenever it happens, against the weekly target) | or a list like Mon,Wed,Sat
// months: blank = all year | Nov = November only | not Nov = every month except November
// The dashboard looks some of these up by name: Workout, Language, Side project, Declutter.
const ITEMS = [
  ['Moved my body',    'Body',      'Workout|Lighter movement', 'Daily', '', '🏃', ''],
  ['Workout',          'Body',      'Workout',                  'Any',   '', '💪', 3],
  ['Outside',          'Body',      'Went outside',             'Daily', '', '🌳', ''],
  ['Water',            'Body',      'enough water',             'Daily', '', '💧', ''],
  ['Food',             'Body',      'Ate in a way',             'Daily', '', '🥗', ''],
  ['Screen-free hour', 'Mind',      'screen-free',              'Daily', '', '📵', ''],
  ['Language',         'Mind',      'language',                 'Daily', '', '🗣️', ''],
  ['Reading',          'Mind',      'Read for',                 'Daily', '', '📖', ''],
  ['Messages',         'Life',      'messages/inbox',           'Daily', '', '📥', ''],
  ['Big goal',         'Life',      'big goal',                 'Daily', '', '🚀', ''],
  ['Side project',     'Commitment','Side project',             'Any',   '', '💻', 3],
  ['Create',           'Commitment','creating something',       'Any',   '', '🎨', 1],
  ['Writing project',  'Commitment','writing project',          'Any',   '', '✍️', 2],
  ['Learning',         'Commitment','learning activity',        'Any',   '', '🎓', 1],
  ['Rest & enjoyment', 'Commitment','rest/enjoyment',           'Any',   '', '🛋️', 1],
  ['Fun & social',     'Commitment','enjoyable/social',         'Any',   '', '🎉', 1],
  ['Weekly reset',     'Weekly',    'Weekly reset',             'Any',   '', '🗓️', 1],
  ['Declutter',        'Weekly',    'Decluttered',              'Any',   '', '🧺', 1],
  ['Life admin',       'Weekly',    'Life admin',               'Any',   '', '🗂️', 1],
];

// ============================================================
//  1. SETUP (run once)
// ============================================================
function setupTracker() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('LT2_SS_ID')) throw new Error('Setup has already run. Run showLinks to see your links.');

  const folder = DriveApp.createFolder(CONFIG.folderName);
  const form = buildForm_();

  let ss = SpreadsheetApp.create('Life Tracker · ' + CONFIG.challengeName);
  const ssId = ss.getId();
  ss.setSpreadsheetTimeZone(CONFIG.tz);
  ss.setSpreadsheetLocale('en_GB');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ssId);
  DriveApp.getFileById(form.getId()).moveTo(folder);
  DriveApp.getFileById(ssId).moveTo(folder);

  let resp = null;
  for (let i = 0; i < 12 && !resp; i++) {
    SpreadsheetApp.flush();
    Utilities.sleep(1500);
    ss = SpreadsheetApp.openById(ssId);
    resp = ss.getSheets().find(s => s.getFormUrl());
  }
  if (!resp) throw new Error('The form was created but its responses tab did not appear. Run setupTracker again in a minute.');
  resp.setName('Responses');

  props.setProperties({ LT2_SS_ID: ssId, LT2_FORM_ID: form.getId() });

  buildSettings_(ss, form);
  const clean = ss.insertSheet('Clean');
  ensureSize_(clean, CONFIG.rows, 19);
  clean.getRange(1, 1, 1, 19).setValues([['Date', 'Timestamp', 'All ticks', 'Mood', 'Energy', 'Satisfaction',
    'Grateful', 'Future Me', 'Notes', 'Writing words', 'Social followers', 'Books', 'Events', 'Practice',
    'Pages read', 'Win', 'Obstacle', 'Priority', '']]).setFontWeight('bold').setBackground('#F1F1F4');
  clean.getRange('A2:A').setNumberFormat('ddd d mmm yyyy');
  clean.getRange('B2:B').setNumberFormat('d mmm yyyy hh:mm');
  clean.setFrozenRows(1);
  rebuildClean_(ss, DAY_Q);
  buildDays_(ss);

  const blank = ss.getSheetByName('Sheet1');
  if (blank) ss.deleteSheet(blank);
  ['Settings', 'Days', 'Clean', 'Responses'].forEach((n, i) => {
    ss.setActiveSheet(ss.getSheetByName(n));
    ss.moveActiveSheet(i + 1);
  });

  addFillIns();   // adds the ✏️ Fill-ins tab and builds the dashboard
  showLinks();
}

// ============================================================
//  FORM
// ============================================================
function buildForm_() {
  const form = FormApp.create('Daily Check-In · ' + CONFIG.challengeName);
  form.setDescription('Tick what happened, rate the day, done. About 90 seconds (3 minutes on Sundays).')
      .setAllowResponseEdits(true)
      .setProgressBar(false)
      .setShowLinkToRespondAgain(false)
      .setConfirmationMessage('Logged ✨ See you tomorrow.');

  form.addDateItem().setTitle('Date')
      .setHelpText("Filled in by your email link. Only change it if you're logging a different day.")
      .setIncludesYear(true).setRequired(false);

  form.addMultipleChoiceItem().setTitle(MOVE_Q).setChoiceValues(MOVE).setRequired(true);
  form.addCheckboxItem().setTitle(DAILY_Q).setChoiceValues(DAILY_TICKS).setRequired(false);
  form.addCheckboxItem().setTitle(PLAN_Q)
      .setHelpText('Anything you did today, whatever day it is. Weekly targets live in Settings.')
      .setChoiceValues(PLAN_TICKS).setRequired(false);

  form.addMultipleChoiceItem().setTitle('Mood').setChoiceValues(RATINGS.mood).setRequired(true);
  form.addMultipleChoiceItem().setTitle('Energy').setChoiceValues(RATINGS.energy).setRequired(true);
  form.addMultipleChoiceItem().setTitle('How satisfied am I with today?').setChoiceValues(RATINGS.sat).setRequired(true);
  form.addTextItem().setTitle("One thing I'm grateful for today").setRequired(true);
  form.addTextItem().setTitle('What did I do today that Future Me will thank me for?').setHelpText('Small counts.').setRequired(false);
  form.addParagraphTextItem().setTitle('Anything else worth remembering about today?').setRequired(false);

  const dayQ = form.addMultipleChoiceItem().setTitle(DAY_Q)
      .setHelpText('Filled in by your email link. On Sundays, tap Next for the weekly review.').setRequired(true);

  // Page 2: Sunday weekly review
  const sunday = form.addPageBreakItem().setTitle('Sunday · Weekly review');
  const num = () => FormApp.createTextValidation().setHelpText('Numbers only').requireNumberGreaterThanOrEqualTo(0).build();
  form.addTextItem().setTitle(SUN.words).setHelpText('Optional. Leave blank if you are not writing anything.').setValidation(num());
  form.addTextItem().setTitle(SUN.social).setValidation(num());
  form.addTextItem().setTitle(SUN.books).setValidation(num());
  form.addTextItem().setTitle(SUN.events).setValidation(num());
  form.addTextItem().setTitle(SUN.practice).setValidation(num());
  form.addTextItem().setTitle(SUN.pages).setValidation(num());
  form.addTextItem().setTitle(SUN.win);
  form.addTextItem().setTitle(SUN.obstacle);
  form.addTextItem().setTitle(SUN.priority);

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  dayQ.setChoices(days.map(d => d === 'Sunday'
    ? dayQ.createChoice(d, sunday)
    : dayQ.createChoice(d, FormApp.PageNavigationType.SUBMIT)));
  return form;
}

// ============================================================
//  SETTINGS
// ============================================================
function buildSettings_(ss, form) {
  const sh = ss.insertSheet('Settings');
  sh.setHiddenGridlines(true);
  sh.getRange('B2').setValue('⚙️ Settings').setFontSize(18).setFontWeight('bold');

  const email = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
  const rows = [
    ['Challenge name',          CONFIG.challengeName, ''],
    ['Challenge start',         CONFIG.startDate, 'Day 1'],
    ['Challenge end',           CONFIG.endDate, 'Last day'],
    ['Writing word goal',       CONFIG.wordGoal, ''],
    ['Followers at start',      '', 'Type your follower count on Day 1'],
    ['Day cutoff hour',         4, 'Submissions before this hour count as the previous day'],
    ['Good day threshold',      4, 'Day Score (average of mood, energy, satisfaction) at or above this = a good day'],
    ['Min days for insights',   5, 'Patterns stay hidden until each side has at least this many days'],
    ['Name',                    CONFIG.name, 'Used in the reminder email'],
    ['Email',                   email, 'Where reminders are sent (your own Google account by default)'],
    ['First reminder hour',     20, '24-hour clock. 20 = 8pm. Run installReminders again after changing'],
    ['Follow-up hour',          21, 'Sent around half past, only if you have not logged yet'],
    ['Form link',               form.getPublishedUrl(), ''],
    ['Form editor',             form.getEditUrl(), ''],
  ];
  sh.getRange(4, 2, rows.length, 3).setValues(rows);
  sh.getRange('B4:B17').setFontWeight('bold');
  sh.getRange('C4:C15').setBackground('#FFF8E7').setHorizontalAlignment('left');
  sh.getRange('C5:C6').setNumberFormat('d mmm yyyy');
  sh.getRange('C7').setNumberFormat('#,##0');
  sh.getRange('D4:D17').setFontColor('#888888').setFontStyle('italic');

  const names = { ChallengeName: 'C4', StartDate: 'C5', EndDate: 'C6', WordGoal: 'C7', SocialStart: 'C8',
    CutoffHour: 'C9', GoodDay: 'C10', MinDays: 'C11', UserName: 'C12', UserEmail: 'C13',
    Reminder1: 'C14', Reminder2: 'C15', FormUrl: 'C16' };
  Object.keys(names).forEach(k => ss.setNamedRange(k, sh.getRange(names[k])));

  const itemRow1 = 21;  // slots 1–30 = rows 21–50
  sh.getRange('B19').setValue('What gets tracked').setFontSize(14).setFontWeight('bold');
  sh.getRange('B20:J20')
    .setValues([['Slot', 'Name', 'Group', 'Keyword (in form option)', 'Days', 'Months', 'Emoji', 'Active', 'Weekly target']])
    .setFontWeight('bold').setBackground('#2F3142').setFontColor('#FFFFFF');

  const table = [];
  for (let i = 0; i < SLOTS; i++) {
    const it = ITEMS[i];
    table.push(it ? [i + 1, it[0], it[1], it[2], it[3], it[4], it[5], '', it[6]] : [i + 1, '', '', '', '', '', '', '', '']);
  }
  sh.getRange(itemRow1, 2, SLOTS, 9).setValues(table);
  const active = sh.getRange(itemRow1, 9, SLOTS, 1);
  active.insertCheckboxes();
  active.setValues(table.map((r, i) => [i < ITEMS.length]));
  sh.getRange(itemRow1, 2, SLOTS, 9).setBorder(true, true, true, true, true, true, '#DDDDDD', SpreadsheetApp.BorderStyle.SOLID);

  const last = itemRow1 + SLOTS + 1;
  sh.getRange(last, 2, 3, 1).setValues([
    ['Days: Daily = every day · Any = counted when it happens, against the weekly target · or list days like Mon,Wed,Sat'],
    ['Months: blank = all year · Nov = November only · not Nov = every month except November'],
    ['To add something: add a tick option to the form, then fill the next empty slot here with a keyword from that option and tick Active.'],
  ]).setFontColor('#888888').setFontStyle('italic');

  sh.setColumnWidth(1, 20); sh.setColumnWidth(2, 170); sh.setColumnWidth(3, 200);
  sh.setColumnWidth(4, 110); sh.setColumnWidth(5, 210); sh.setColumnWidths(6, 5, 100);
  sh.setFrozenRows(0);
}

// ============================================================
//  DAYS – one row per calendar day from the challenge start
// ============================================================
//  A Date | B Challenge day | C Weekday | D Week start | E Month | F Logged | G All ticks
//  H–AK Items 1–30 (1 done · 0 not done · "" not scheduled · m = scheduled but not logged)
//  AL Mood AM Energy AN Satisfaction AO Day score AP Good day AQ Done AR Scheduled
//  AS Writing words AT Social followers AU Books AV Events AW Practice AX Pages read
//  AY Grateful AZ Future Me BA Notes BB Win BC Obstacle BD Priority | BE–CH Streaks 1–30
function buildDays_(ss) {
  const sh = ss.insertSheet('Days');
  ensureSize_(sh, CONFIG.rows, 86);
  const itemRow1 = findItemRow_(ss);

  const headers = ['Date', 'Day #', 'Weekday', 'Week start', 'Month', 'Logged', 'All ticks'];
  for (let k = 0; k < SLOTS; k++) headers.push('');
  headers.push('Mood', 'Energy', 'Satisfaction', 'Day score', 'Good day', 'Done', 'Scheduled',
    'Writing words', 'Social followers', 'Books', 'Events', 'Practice', 'Pages read',
    'Grateful', 'Future Me', 'Notes', 'Win', 'Obstacle', 'Priority');
  for (let k = 0; k < SLOTS; k++) headers.push('');
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#F1F1F4');

  const L = colL_;
  const f = {};
  f.A = '=IF(TODAY()<INT(StartDate),"",SEQUENCE(TODAY()-INT(StartDate)+1,1,INT(StartDate)))';
  f.B = '=ARRAYFORMULA(IF($A2:$A="","",IF(($A2:$A>=INT(StartDate))*($A2:$A<=INT(EndDate)),$A2:$A-INT(StartDate)+1,"")))';
  f.C = '=ARRAYFORMULA(IF($A2:$A="","",TEXT($A2:$A,"ddd")))';
  f.D = '=ARRAYFORMULA(IF($A2:$A="","",$A2:$A-WEEKDAY($A2:$A,3)))';
  f.E = '=ARRAYFORMULA(IF($A2:$A="","",MONTH($A2:$A)))';
  f.F = '=ARRAYFORMULA(IF($A2:$A="","",IF(ISNUMBER(MATCH($A2:$A,Clean!$A$2:$A,0)),1,0)))';
  f.G = look_(3, true);

  for (let k = 1; k <= SLOTS; k++) {
    const r = itemRow1 + k - 1;
    const col = L(7 + k);      // H…AK (formulas written by rebuildDayItems_)
    const sCol = L(56 + k);    // BE…CH
    const S = c => `Settings!$${c}$${r}`;
    sh.getRange(col + '1').setFormula(`=IF(${S('C')}="","Slot ${k}",${S('H')}&" "&${S('C')})`);
    sh.getRange(sCol + '1').setFormula(`=IF(${S('C')}="","Streak ${k}","🔥 "&${S('C')})`);
    f[sCol] = `=ARRAYFORMULA(IF($A2:$A="","",SCAN(0,${col}2:${col},LAMBDA(a,x,IF(x="",a,IF(x=1,a+1,0))))))`;
  }

  const mask = `((Settings!$C$${itemRow1}:$C$${itemRow1 + SLOTS - 1}<>"")*` +
               `(Settings!$I$${itemRow1}:$I$${itemRow1 + SLOTS - 1}=TRUE)*` +
               `(Settings!$F$${itemRow1}:$F$${itemRow1 + SLOTS - 1}<>"Any"))`;
  f.AL = look_(4); f.AM = look_(5); f.AN = look_(6);
  f.AO = '=ARRAYFORMULA(IF($F2:$F=1,IFERROR(ROUND(($AL2:$AL+$AM2:$AM+$AN2:$AN)/3,2),""),""))';
  f.AP = '=ARRAYFORMULA(IF($AO2:$AO="","",IF($AO2:$AO>=GoodDay,1,0)))';
  f.AQ = `=ARRAYFORMULA(IF($F2:$F<>1,"",MMULT(IF($H2:$AK=1,1,0),${mask})))`;
  f.AR = `=ARRAYFORMULA(IF($F2:$F<>1,"",MMULT(IF(ISNUMBER($H2:$AK),1,0),${mask})))`;
  f.AS = look_(10); f.AT = look_(11); f.AU = look_(12); f.AV = look_(13); f.AW = look_(14); f.AX = look_(15);
  f.AY = look_(7, true); f.AZ = look_(8, true); f.BA = look_(9, true);
  f.BB = look_(16, true); f.BC = look_(17, true); f.BD = look_(18, true);

  Object.keys(f).forEach(c => sh.getRange(c + '2').setFormula(f[c]));
  sh.getRange('A2:A').setNumberFormat('ddd d mmm yyyy');
  sh.getRange('D2:D').setNumberFormat('d mmm yyyy');
  sh.getRange('AO2:AO').setNumberFormat('0.00');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(2);
  sh.setColumnWidth(1, 130);
}

function look_(n, asText) {
  const v = `VLOOKUP($A2:$A,Clean!$A$2:$R,${n},FALSE)` + (asText ? '&""' : '');
  return `=ARRAYFORMULA(IF($F2:$F=1,IFERROR(${v},""),""))`;
}


// ============================================================
//  REMINDER EMAILS
// ============================================================
function sendReminder() { sendCheckin_(false, false); }
function sendFollowUp() { sendCheckin_(true, false); }
function sendTestEmail() { sendCheckin_(false, true); }

function installReminders() {
  const ss = getSS_();
  ScriptApp.getProjectTriggers()
    .filter(t => ['sendReminder', 'sendFollowUp'].includes(t.getHandlerFunction()))
    .forEach(t => ScriptApp.deleteTrigger(t));
  const h1 = Number(ss.getRangeByName('Reminder1').getValue()) || 20;
  const h2 = Number(ss.getRangeByName('Reminder2').getValue()) || 21;
  ScriptApp.newTrigger('sendReminder').timeBased().everyDays(1).atHour(h1).nearMinute(0).inTimezone(CONFIG.tz).create();
  ScriptApp.newTrigger('sendFollowUp').timeBased().everyDays(1).atHour(h2).nearMinute(30).inTimezone(CONFIG.tz).create();
  Logger.log(`Reminders on: daily around ${h1}:00, follow-up around ${h2}:30 (only if not logged).`);
}

function sendCheckin_(isFollowUp, force) {
  const ss = getSS_();
  const tz = CONFIG.tz;
  const fmt = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const now = new Date();
  const today = fmt(now);
  const start = fmt(ss.getRangeByName('StartDate').getValue());
  const end = fmt(ss.getRangeByName('EndDate').getValue());

  if (!force && today < start) return;                 // challenge not started yet
  const logged = loggedDates_(ss);
  if (!force && logged.has(today)) return;             // already done today

  const dayNum = dayDiff_(start, today) + 1;
  const total = dayDiff_(start, end) + 1;
  const inChallenge = today >= start && today <= end;
  const name = ss.getRangeByName('UserName').getValue() || 'you';
  const challenge = ss.getRangeByName('ChallengeName').getValue();
  const isSunday = Utilities.formatDate(now, tz, 'u') === '7';
  const url = prefillUrl_(today);

  const yesterday = fmt(new Date(now.getTime() - 864e5));
  const missedYesterday = !isFollowUp && yesterday >= start && !logged.has(yesterday);

  const lines = ['Tick, rate, done.', 'Small steps count. Log them.', 'Future you is watching 👀',
    'Ninety seconds. You know the drill.', 'Show up for the streak.', 'Rest days count too.'];
  const heading = inChallenge ? `Day ${dayNum} of ${total}` : 'Daily check-in';
  const subject = isFollowUp
    ? `Still time for today's check-in${inChallenge ? ` (Day ${dayNum})` : ''}`
    : (isSunday ? `🗓️ ${heading}: Sunday weekly review` : `✨ ${heading}: today's check-in`);
  const intro = isFollowUp
    ? "Today isn't logged yet. Still time, it takes about 90 seconds."
    : (isSunday ? `Hi ${name}, it's weekly review day. About 3 minutes.` : `Hi ${name}. ${lines[(Math.max(dayNum, 1) - 1) % lines.length]}`);

  const html = `
  <div style="font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;color:#2F3142">
    ${inChallenge ? `<div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#9B7EDE;font-weight:700">${challenge}</div>` : ''}
    <div style="font-size:28px;font-weight:800;margin:6px 0 8px">${heading}</div>
    ${inChallenge ? progressBar_(dayNum, total) : ''}
    <p style="font-size:16px;line-height:1.5;margin:16px 0 22px">${intro}</p>
    <a href="${url}" style="display:inline-block;background:#2F3142;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:15px 28px;border-radius:999px">Complete Today's Check-In →</a>
    ${missedYesterday ? `<p style="font-size:14px;margin:22px 0 0">Missed yesterday? <a href="${prefillUrl_(yesterday)}" style="color:#9B7EDE;font-weight:600">Log yesterday here</a></p>` : ''}
    <p style="font-size:12px;color:#9A9AA5;margin-top:30px">${isFollowUp ? 'This is the only follow-up today.' : 'If today is not logged by about 9:30pm, you will get one gentle follow-up.'}</p>
  </div>`;

  MailApp.sendEmail({
    to: ss.getRangeByName('UserEmail').getValue(),
    subject: subject,
    htmlBody: html,
    name: 'Life Tracker',
  });
}

function progressBar_(day, total) {
  const pct = Math.max(0, Math.min(100, Math.round(day / total * 100)));
  return `<div style="background:#EEEAF8;border-radius:999px;height:8px;overflow:hidden"><div style="background:#9B7EDE;height:8px;width:${pct}%"></div></div>`;
}

function loggedDates_(ss) {
  const sh = ss.getSheetByName('Clean');
  const n = sh.getLastRow();
  const set = new Set();
  if (n < 2) return set;
  sh.getRange(2, 1, n - 1, 1).getValues().forEach(r => {
    if (r[0] instanceof Date) set.add(Utilities.formatDate(r[0], CONFIG.tz, 'yyyy-MM-dd'));
  });
  return set;
}

// dateStr = 'yyyy-MM-dd'. Returns a form link with Date and "Today is…" filled in.
function prefillUrl_(dateStr) {
  const form = FormApp.openById(PropertiesService.getScriptProperties().getProperty('LT2_FORM_ID'));
  const items = form.getItems();
  const dateItem = items.find(i => i.getType() === FormApp.ItemType.DATE).asDateItem();
  const dayItem = items.find(i => i.getTitle() === DAY_Q).asMultipleChoiceItem();
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return form.createResponse()
    .withItemResponse(dateItem.createResponse(date))
    .withItemResponse(dayItem.createResponse(weekday))
    .toPrefilledUrl();
}

function dayDiff_(a, b) {
  const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / 864e5);
}

// ============================================================
//  TEST DATA
// ============================================================
function generateTestData() {
  const ss = getSS_();
  const resp = ss.getSheetByName('Responses');
  const head = resp.getRange(1, 1, 1, resp.getLastColumn()).getValues()[0].map(String);
  const DAYS = 28;
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const first = new Date(today); first.setDate(first.getDate() - DAYS);
  ss.getRangeByName('StartDate').setValue(first);

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const chance = p => Math.random() < p;
  const clamp = x => Math.max(1, Math.min(5, Math.round(x)));
  const noise = () => (Math.random() - 0.5) * 1.8;
  const grateful = ['Sunny walk', 'Long chat with a friend', 'Clean sheets', 'A good book', 'Hot coffee', 'Dinner out'];
  const future = ['Finished a chapter', 'Meal prepped', 'Went to bed early', 'Booked a class', 'Cleared my inbox'];
  let social = Number(ss.getRangeByName('SocialStart').getValue()) || 800;
  let words = 0;

  const rows = [];
  for (let i = 0; i < DAYS; i++) {
    const d = new Date(first); d.setDate(first.getDate() + i);
    if (chance(0.07)) continue;
    const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
    const move = chance(0.45) ? MOVE[0] : (chance(0.6) ? MOVE[1] : MOVE[2]);
    const daily = DAILY_TICKS.filter(() => chance(0.65));
    const plan = PLAN_TICKS.filter(() => chance(0.2));
    const out = daily.includes(DAILY_TICKS[0]);
    const mood = clamp(2.7 + (out ? 0.6 : 0) + (move === MOVE[0] ? 0.4 : 0) + noise());
    const energy = clamp(2.6 + (move !== MOVE[2] ? 0.6 : 0) + noise());
    const sat = clamp(2.6 + daily.length * 0.15 + noise());

    const v = {};
    v['Timestamp'] = new Date(d.getTime() + (8.5 + Math.random()) * 3600e3);
    v['Date'] = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    v[MOVE_Q] = move;
    v[DAILY_Q] = daily.join(', ');
    v[PLAN_Q] = plan.join(', ');
    v['Mood'] = RATINGS.mood[mood - 1];
    v['Energy'] = RATINGS.energy[energy - 1];
    v['How satisfied am I with today?'] = RATINGS.sat[sat - 1];
    v["One thing I'm grateful for today"] = pick(grateful);
    v['What did I do today that Future Me will thank me for?'] = chance(0.8) ? pick(future) : '';
    v['Anything else worth remembering about today?'] = 'TEST DATA';
    v[DAY_Q] = wd;
    if (wd === 'Sunday') {
      social += 5 + Math.floor(Math.random() * 15);
      words += 3000 + Math.floor(Math.random() * 6000);
      v[SUN.words] = words; v[SUN.social] = social;
      v[SUN.books] = Math.floor(Math.random() * 2); v[SUN.events] = Math.floor(Math.random() * 3);
      v[SUN.practice] = Math.floor(Math.random() * 4); v[SUN.pages] = 40 + Math.floor(Math.random() * 120);
      v[SUN.win] = 'Kept my language streak'; v[SUN.obstacle] = 'Busy week at work'; v[SUN.priority] = 'Side project launch plan';
    }
    rows.push(head.map(h => (h in v ? v[h] : '')));
  }
  resp.getRange(resp.getLastRow() + 1, 1, rows.length, head.length).setValues(rows);
  Logger.log(`Added ${rows.length} test days. Challenge start temporarily set to ${first.toDateString()}.`);
}

function clearTestData() {
  const ss = getSS_();
  const resp = ss.getSheetByName('Responses');
  const last = resp.getLastRow();
  const head = resp.getRange(1, 1, 1, resp.getLastColumn()).getValues()[0].map(String);
  const notesCol = head.indexOf('Anything else worth remembering about today?') + 1;
  if (last >= 2 && notesCol > 0) {
    const notes = resp.getRange(2, notesCol, last - 1, 1).getValues().map(r => r[0]);
    let i = notes.length - 1;
    while (i >= 0) {
      if (notes[i] === 'TEST DATA') {
        let j = i;
        while (j - 1 >= 0 && notes[j - 1] === 'TEST DATA') j--;
        resp.deleteRows(j + 2, i - j + 1);
        i = j - 1;
      } else i--;
    }
  }
  ss.getRangeByName('StartDate').setValue(CONFIG.startDate);
  Logger.log('Test data removed. Challenge start reset to ' + CONFIG.startDate.toDateString());
}

// ============================================================
//  HELPERS
// ============================================================
function showLinks() {
  const p = PropertiesService.getScriptProperties();
  const ss = SpreadsheetApp.openById(p.getProperty('LT2_SS_ID'));
  const form = FormApp.openById(p.getProperty('LT2_FORM_ID'));
  Logger.log('SPREADSHEET: ' + ss.getUrl());
  Logger.log('FORM (edit): ' + form.getEditUrl());
  Logger.log("TODAY'S CHECK-IN LINK: " + prefillUrl_(Utilities.formatDate(new Date(), CONFIG.tz, 'yyyy-MM-dd')));
}

function getSS_() {
  const id = PropertiesService.getScriptProperties().getProperty('LT2_SS_ID');
  if (!id) throw new Error('Run setupTracker first.');
  return SpreadsheetApp.openById(id);
}

function ensureSize_(sh, rows, cols) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}

function colL_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}


// ============================================================
//  DASHBOARD  ·  run buildDashboard
//  (safe to re-run: it deletes and rebuilds the 🏠 dashboard, 📅 Week and Calc tabs only.
//   Your data is never touched.)
// ============================================================
const DASH = '🏠 Dashboard';
const C = { ink: '#2F3142', purple: '#9B7EDE', teal: '#4CB5AE', coral: '#F4845F', pink: '#E573A6',
            gold: '#F2B544', blue: '#5DA9E9', green: '#6BBF59', grey: '#8A8A99', bg: '#F7F5FB', line: '#E6E2F0' };

function buildDashboard() {
  const ss = getSS_();
  [DASH, WEEK, 'Calc'].forEach(n => { const s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); });

  const itemRow1 = findItemRow_(ss);
  const tz = CONFIG.tz, fmt = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const startStr = fmt(ss.getRangeByName('StartDate').getValue());
  const endStr = fmt(ss.getRangeByName('EndDate').getValue());
  const totalDays = dayDiff_(startStr, endStr) + 1;
  const [y, m, d] = startStr.split('-').map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // Monday = 0
  const nWeeks = Math.ceil((totalDays + dow) / 7);

  buildCalcTab_(ss, itemRow1, nWeeks, totalDays);
  buildDashTab_(ss, nWeeks, totalDays);
  buildWeekTab_(ss, nWeeks, itemRow1);
  buildFeed_(ss);

  ['Calc', 'Clean', 'Responses'].forEach(n => ss.getSheetByName(n).hideSheet());
  const dash = ss.getSheetByName(DASH);
  ss.setActiveSheet(ss.getSheetByName(WEEK));
  ss.moveActiveSheet(1);
  ss.setActiveSheet(dash);
  ss.moveActiveSheet(1);
  Logger.log('Dashboard built ✅  Open the spreadsheet: 🏠 Dashboard and 📅 Week tabs.');
}

function findItemRow_(ss) {
  const vals = ss.getSheetByName('Settings').getRange('B1:B100').getValues();
  const i = vals.findIndex(r => r[0] === 'Slot');
  if (i < 0) throw new Error('Could not find the habit table (the "Slot" header) in the Settings tab.');
  return i + 2;
}

// ------------------------------------------------------------
//  CALC (hidden): every number the dashboard shows
// ------------------------------------------------------------
//  A–P  item table (rows 2–31)        Q–R  headline numbers (rows 2–17)
//  T–W  daily mood table              Y–AH weekly table
function buildCalcTab_(ss, ir, nWeeks, totalDays) {
  const sh = ss.insertSheet('Calc');
  ensureSize_(sh, Math.max(120, totalDays + 5), 40 + 2 * nWeeks);

  sh.getRange('A1:P1').setValues([['Slot', 'Name', 'Emoji', 'Group', 'Days', 'Months', 'Active', 'Weekly target',
    'Done', 'Out of', 'Rate', 'Current streak', 'Best streak', 'Target total', 'Target to date', 'Display']]);

  const rows = [];
  for (let k = 1; k <= SLOTS; k++) {
    const r = k + 1, s = ir + k - 1;
    const item = `INDEX(Days!$H$2:$AK,0,$A${r})`;
    const streak = `INDEX(Days!$BE$2:$CH,0,$A${r})`;
    const count = end => `ARRAYFORMULA(LET(a,INT(StartDate),b,${end},d,SEQUENCE(MAX(1,b-a+1),1,a),` +
      `ok,IF(OR($E${r}="Daily",$E${r}="Any"),d^0,--ISNUMBER(SEARCH(TEXT(d,"ddd"),$E${r})))*` +
      `IF($F${r}="",d^0,IF(LEFT(LOWER($F${r}),4)="not ",1-ISNUMBER(SEARCH(TEXT(d,"mmm"),$F${r})),--ISNUMBER(SEARCH(TEXT(d,"mmm"),$F${r})))),` +
      `IF(b<a,0,SUM(ok))))`;
    const weekly = end => `IF(N($H${r})=0,"",ROUND(${count(end)}/7*$H${r}))`;
    rows.push([
      `=IF(Settings!$C$${s}="","",Settings!$C$${s})`,
      `=Settings!$H$${s}`,
      `=Settings!$D$${s}`,
      `=Settings!$F$${s}`,
      `=Settings!$G$${s}`,
      `=Settings!$I$${s}`,
      `=Settings!$J$${s}`,
      `=IF($B${r}="","",COUNTIFS(${item},1,Days!$B$2:$B,">0"))`,
      `=IF($B${r}="","",IF($E${r}="Any",$O${r},COUNTIFS(${item},0,Days!$B$2:$B,">0")+$I${r}))`,
      `=IF(OR($B${r}="",N($J${r})=0),"",MIN(1,$I${r}/$J${r}))`,
      `=IF(OR($B${r}="",$E${r}="Any"),"",IFERROR(LET(rw,TODAY()-INT(StartDate)+1,sc,${streak},it,${item},` +
        `IF(INDEX(it,rw)="m",IF(rw>1,INDEX(sc,rw-1),0),INDEX(sc,rw))),0))`,
      `=IF(OR($B${r}="",$E${r}="Any"),"",MAX(${streak}))`,
      `=IF($B${r}="","",IF($E${r}="Any",${weekly('INT(EndDate)')},${count('INT(EndDate)')}))`,
      `=IF($B${r}="","",IF(TODAY()<INT(StartDate),0,IF($E${r}="Any",${weekly('MIN(TODAY(),INT(EndDate))')},${count('MIN(TODAY(),INT(EndDate))')})))`,
      `=IF($B${r}="","",$C${r}&" "&$B${r})`,
    ]);
  }
  sh.getRange(2, 1, SLOTS, 1).setValues(Array.from({ length: SLOTS }, (_, i) => [i + 1]));
  sh.getRange(2, 2, SLOTS, 15).setFormulas(rows);

  const inCh = 'Days!$B$2:$B,">0"';
  const latest = (col, fallback) =>
    `=IFERROR(INDEX(SORT(FILTER({Days!$A$2:$A,Days!$${col}$2:$${col}},ISNUMBER(Days!$${col}$2:$${col}),Days!$${col}$2:$${col}>0),1,FALSE),1,2),${fallback})`;
  const kv = [
    ['Day number', '=IF(TODAY()<INT(StartDate),0,MIN(TODAY(),INT(EndDate))-INT(StartDate)+1)'],
    ['Total days', '=INT(EndDate)-INT(StartDate)+1'],
    ['Days logged', `=COUNTIFS(Days!$F$2:$F,1,${inCh})`],
    ['Commitment rate', '=IFERROR(ARRAYFORMULA(SUM(IF(ISNUMBER($J$2:$J$31)*($G$2:$G$31=TRUE),IF($I$2:$I$31<$J$2:$J$31,$I$2:$I$31,$J$2:$J$31),0))/SUM(IF(ISNUMBER($J$2:$J$31)*($G$2:$G$31=TRUE),$J$2:$J$31,0))),"")'],
    ['Avg mood', `=IFERROR(AVERAGEIFS(Days!$AL$2:$AL,${inCh}),"")`],
    ['Avg energy', `=IFERROR(AVERAGEIFS(Days!$AM$2:$AM,${inCh}),"")`],
    ['Avg satisfaction', `=IFERROR(AVERAGEIFS(Days!$AN$2:$AN,${inCh}),"")`],
    ['Writing words', '=IFERROR(MAX(FILTER(Days!$AS$2:$AS,ISNUMBER(Days!$AS$2:$AS))),0)'],
    ['Followers latest', latest('AT', 'N(SocialStart)')],
    ['Pages read', `=SUMIFS(Days!$AX$2:$AX,${inCh})`],
    ['Books finished', `=SUMIFS(Days!$AU$2:$AU,${inCh})`],
    ['Events & classes', `=SUMIFS(Days!$AV$2:$AV,${inCh})`],
    ['Practice sessions', `=SUMIFS(Days!$AW$2:$AW,${inCh})`],
    ['(not used)', '=""'],
    ['(not used)', '=""'],
    ['Good days', `=COUNTIFS(Days!$AP$2:$AP,1,${inCh})`],
  ];
  sh.getRange(2, 17, kv.length, 1).setValues(kv.map(r => [r[0]]));
  sh.getRange(2, 18, kv.length, 1).setFormulas(kv.map(r => [r[1]]));

  // Daily table (T–W)
  sh.getRange('T1:W1').setValues([['Day', 'Mood', 'Energy', 'Satisfaction']]);
  sh.getRange('T2').setFormula('=IFERROR(FILTER({Days!$B$2:$B,Days!$AL$2:$AL,Days!$AM$2:$AM,Days!$AN$2:$AN},ISNUMBER(Days!$B$2:$B)),"")');

  // Weekly table (Y–AH)
  sh.getRange('Y1:AG1').setValues([['Week', 'Week start', 'Commitment %', 'Workouts', 'Target',
    'Language days', 'Writing words', 'Goal', 'Followers']]);
  const slot = name => `MATCH("${name}",$B$2:$B$31,0)`;
  const wk = [];
  for (let i = 1; i <= nWeeks; i++) {
    const r = i + 1, prev = r - 1;
    const future = `$Z${r}>TODAY()`;
    // latest value logged that week, otherwise carry last week's (or the starting count)
    const latestWeek = (col, start, selfCol) =>
      `=IF(${future},"",IFERROR(INDEX(SORT(FILTER({Days!$A$2:$A,Days!$${col}$2:$${col}},Days!$D$2:$D=$Z${r},ISNUMBER(Days!$${col}$2:$${col}),Days!$${col}$2:$${col}>0),1,FALSE),1,2),${i === 1 ? start : `N($${selfCol}${prev})`}))`;
    wk.push([
      `=TEXT($Z${r},"d mmm")`,
      `=INT(StartDate)-WEEKDAY(INT(StartDate),3)+7*${i - 1}`,
      weekRate_(r, i, nWeeks),
      `=IF(${future},"",IFERROR(COUNTIFS(INDEX(Days!$H$2:$AK,0,${slot('Workout')}),1,Days!$D$2:$D,$Z${r}),""))`,
      `=IFERROR(XLOOKUP("Workout",$B$2:$B$31,$H$2:$H$31),3)`,
      `=IF(${future},"",IFERROR(COUNTIFS(INDEX(Days!$H$2:$AK,0,${slot('Language')}),1,Days!$D$2:$D,$Z${r}),""))`,
      `=IF(${future},"",MAX(${i === 1 ? 0 : `N($AE${prev})`},IFERROR(MAXIFS(Days!$AS$2:$AS,Days!$D$2:$D,$Z${r}),0)))`,
      `=WordGoal`,
      latestWeek('AT', 'N(SocialStart)', 'AG'),
    ]);
  }
  sh.getRange(2, 25, nWeeks, 9).setFormulas(wk);
  buildWeekMatrices_(sh, nWeeks);
  sh.getRange(2, 26, nWeeks, 1).setNumberFormat('d mmm yyyy');
  sh.getRange(2, 27, nWeeks, 1).setNumberFormat('0%');
  sh.getRange('I2:J31').setNumberFormat('0');
  sh.getRange('L2:O31').setNumberFormat('0');
  sh.getRange('R2:R4').setNumberFormat('0');
  sh.getRange('R9:R17').setNumberFormat('#,##0');
  sh.getRange(2, 28, nWeeks, 4).setNumberFormat('#,##0');
  sh.getRange(2, 32, nWeeks, 2).setNumberFormat('#,##0');
  sh.getRange('T2:W120').setNumberFormat('0');
  sh.getRange('K2:K31').setNumberFormat('0%');
  sh.getRange('R5').setNumberFormat('0%');
  sh.getRange('R6:R8').setNumberFormat('0.0');
  sh.getRange('A1:AH1').setFontWeight('bold');
}

// ------------------------------------------------------------
//  DASHBOARD TAB
// ------------------------------------------------------------
function buildDashTab_(ss, nWeeks, totalDays) {
  const sh = ss.insertSheet(DASH);
  ensureSize_(sh, 130, 17);
  sh.setHiddenGridlines(true);
  sh.setTabColor(C.purple);
  sh.getRange('A1:Q130').setBackground(C.bg).setFontFamily('Poppins').setFontColor(C.ink).setVerticalAlignment('middle');

  // Grid: 4 tiles of 3 columns, with thin gap columns
  [1, 5, 9, 13, 17].forEach(c => sh.setColumnWidth(c, 16));
  [2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15, 16].forEach(c => sh.setColumnWidth(c, 82));

  const K = n => `Calc!$R$${n}`;   // headline numbers
  const X = (name, col) => `IFERROR(XLOOKUP("${name}",Calc!$B$2:$B$31,Calc!$${col}$2:$${col}$31),"—")`;

  // Header
  sh.setRowHeight(1, 16);
  sh.getRange('B2:P2').merge().setFormula('=UPPER(ChallengeName)').setFontSize(26).setFontWeight('bold');
  sh.setRowHeight(2, 48);
  sh.getRange('B3:P3').merge().setFormula(
    `=IF(${K(2)}=0,"Starts "&TEXT(StartDate,"dddd d mmmm")&"  ·  "&${K(3)}&" days",` +
    `"Day "&${K(2)}&" of "&${K(3)}&"   ·   "&TEXT(StartDate,"d mmm")&" → "&TEXT(EndDate,"d mmm yyyy"))` +
    `&IFERROR("   ·   last check-in "&TEXT(MAX(Clean!$A$2:$A),"ddd d mmm"),"")`)
    .setFontSize(11).setFontColor(C.grey);
  sh.getRange('B4:P4').merge().setFormula(
    `=IFERROR(SPARKLINE(${K(2)}/${K(3)},{"charttype","bar";"max",1;"color1","${C.purple}"}),"")`);
  sh.setRowHeight(4, 14);
  sh.setRowHeight(5, 18);

  // Tiles: [row, col, colour, label, value formula, sub formula, value number format]
  const T = [
    [6, 2, C.purple, 'COMMITMENT RATE', `=IF(${K(5)}="","—",${K(5)})`, `=${K(4)}&" of "&${K(2)}&" days logged"`, '0%'],
    [6, 6, C.coral, 'LANGUAGE STREAK 🔥', `=${X('Language', 'L')}&" days"`, `="Best "&${X('Language', 'M')}&"  ·  "&${X('Language', 'I')}&" / "&${K(2)}&" days"`],
    [6, 10, C.teal, 'WORKOUTS 💪', `=${X('Workout', 'I')}&" / "&${X('Workout', 'N')}`, `="On pace: "&${X('Workout', 'O')}&" by today"`],
    [6, 14, C.pink, 'SIDE PROJECT 💻', `=${X('Side project', 'I')}&" / "&${X('Side project', 'N')}`, `="On pace: "&${X('Side project', 'O')}&" blocks by today"`],

    [10, 2, C.gold, 'WRITING WORDS ✍️', `=TEXT(${K(9)},"#,##0")&" / "&TEXT(WordGoal,"#,##0")`,
      `=IFERROR(SPARKLINE(MIN(1,${K(9)}/WordGoal),{"charttype","bar";"max",1;"color1","${C.gold}"}),"")`],
    [10, 6, C.pink, 'FOLLOWERS 📸', `=TEXT(SocialStart,"#,##0")&" → "&TEXT(${K(10)},"#,##0")`,
      `=IF(N(SocialStart)=0,"Add your starting count in Settings",TEXT(${K(10)}-SocialStart,"+#,##0;-#,##0;0")&" followers  ("&TEXT((${K(10)}-SocialStart)/SocialStart,"+0.0%;-0.0%;0%")&")")`],
    [10, 10, C.ink, 'PAGES READ 📖', `=${K(11)}`, `="this challenge"`, '#,##0'],
    [10, 14, C.blue, 'BOOKS FINISHED 📚', `=${K(12)}`, `="this challenge"`, '0'],

    [14, 2, C.green, 'DECLUTTERED ZONES 🧺', `=${X('Declutter', 'I')}`, `="target "&${X('Declutter', 'N')}&" by the end"`, '0'],
    [14, 6, C.teal, 'EVENTS & CLASSES 🎟️', `=${K(13)}`, `="this challenge"`, '0'],
    [14, 10, C.coral, 'PRACTICE SESSIONS 🎯', `=${K(14)}`, `="this challenge"`, '0'],
    [14, 14, C.pink, 'DAYS LOGGED 🗓️', `=${K(4)}`, `="of "&${K(2)}&" so far"`, '0'],

    [18, 2, C.purple, 'AVERAGE MOOD', `=IF(${K(6)}="","—",TEXT(${K(6)},"0.0")&" / 5")`, `="1 Rough → 5 Great"`],
    [18, 6, C.gold, 'AVERAGE ENERGY', `=IF(${K(7)}="","—",TEXT(${K(7)},"0.0")&" / 5")`, `="1 Empty → 5 Buzzing"`],
    [18, 10, C.teal, 'AVERAGE SATISFACTION', `=IF(${K(8)}="","—",TEXT(${K(8)},"0.0")&" / 5")`, `="1 Wasted → 5 Brilliant"`],
    [18, 14, C.green, 'GOOD DAYS ✨', `=${K(17)}`, `="Day score of "&GoodDay&" or more"`, '0'],
  ];
  T.forEach(t => tile_(sh, ...t));

  // Charts
  const calc = ss.getSheetByName('Calc');
  const W = nWeeks + 1;
  const base = (title, extra) => Object.assign({
    title: title, width: 508, height: 290, backgroundColor: '#FFFFFF', fontName: 'Poppins',
    titleTextStyle: { fontSize: 13, bold: true, color: C.ink },
    legend: { position: 'none' },
    chartArea: { left: 48, top: 44, width: '84%', height: '62%' },
    hAxis: { textStyle: { color: C.grey, fontSize: 10 } },
    vAxis: { textStyle: { color: C.grey, fontSize: 10 }, gridlines: { color: '#EEEEEE' }, minValue: 0 },
  }, extra || {});
  const chart = (type, ranges, row, col, opts) => {
    let b = sh.newChart().setChartType(type).setNumHeaders(1).setPosition(row, col, 0, 0);
    ranges.forEach(r => { b = b.addRange(calc.getRange(r)); });
    Object.keys(opts).forEach(k => { b = b.setOption(k, opts[k]); });
    sh.insertChart(b.build());
  };
  const LINE = Charts.ChartType.LINE, COL = Charts.ChartType.COLUMN, COMBO = Charts.ChartType.COMBO;

  sh.getRange('B22').setValue('TRENDS').setFontSize(10).setFontWeight('bold').setFontColor(C.grey);
  chart(LINE, [`T1:W${totalDays + 1}`], 23, 2, base('Daily mood, energy & satisfaction', {
    colors: [C.purple, C.gold, C.teal], lineWidth: 3, pointSize: 4, legend: { position: 'bottom' },
    vAxis: { viewWindow: { min: 1, max: 5 }, ticks: [1, 2, 3, 4, 5], textStyle: { color: C.grey, fontSize: 10 }, gridlines: { color: '#EEEEEE' } },
    hAxis: { title: 'Day', textStyle: { color: C.grey, fontSize: 10 }, titleTextStyle: { color: C.grey, fontSize: 10, italic: false } },
  }));
  chart(COL, [`Y1:Y${W}`, `AA1:AA${W}`], 23, 10, base('Weekly commitment rate', {
    colors: [C.purple], vAxis: { format: '0%', viewWindow: { min: 0, max: 1 }, textStyle: { color: C.grey, fontSize: 10 }, gridlines: { color: '#EEEEEE' } },
  }));
  chart(COMBO, [`Y1:Y${W}`, `AB1:AC${W}`], 39, 2, base('Workouts per week', {
    colors: [C.teal, C.coral], seriesType: 'bars', series: { 1: { type: 'line', lineDashStyle: [4, 4], lineWidth: 2 } },
    legend: { position: 'bottom' },
  }));
  chart(COL, [`Y1:Y${W}`, `AD1:AD${W}`], 39, 10, base('Language: days practised per week', {
    colors: [C.coral], vAxis: { viewWindow: { min: 0, max: 7 }, ticks: [0, 1, 2, 3, 4, 5, 6, 7], textStyle: { color: C.grey, fontSize: 10 }, gridlines: { color: '#EEEEEE' } },
  }));
  chart(LINE, [`Y1:Y${W}`, `AE1:AF${W}`], 55, 2, base('Writing project: word count', {
    colors: [C.gold, '#CCCCCC'], lineWidth: 3, pointSize: 5, legend: { position: 'bottom' },
    series: { 1: { lineDashStyle: [4, 4], lineWidth: 2, pointSize: 0 } },
  }));
  chart(LINE, [`Y1:Y${W}`, `AG1:AG${W}`], 55, 10, base('Followers', {
    colors: [C.pink], lineWidth: 3, pointSize: 5, vAxis: { textStyle: { color: C.grey, fontSize: 10 }, gridlines: { color: '#EEEEEE' } },
  }));

  // Habits & commitments table
  const h = 72;
  sh.getRange(h - 1, 2).setValue('HABITS & COMMITMENTS').setFontSize(10).setFontWeight('bold').setFontColor(C.grey);
  const cols = { 2: ['Habit', 'P'], 6: ['Group', 'D'], 7: ['Done', 'I'], 8: ['Out of', 'J'], 10: ['Rate', 'K'],
                 11: ['Streak 🔥', 'L'], 12: ['Best', 'M'], 14: ['On pace', 'O'], 15: [`All ${totalDays} days`, 'N'] };
  Object.keys(cols).forEach(c => {
    const [label, src] = cols[c];
    sh.getRange(h, Number(c)).setValue(label);
    sh.getRange(h + 1, Number(c)).setFormula(
      `=IFERROR(FILTER(Calc!$${src}$2:$${src}$31,Calc!$B$2:$B$31<>"",Calc!$G$2:$G$31=TRUE),"")`);
  });
  sh.getRange(h, 2, 1, 15).setFontWeight('bold').setFontSize(9).setFontColor(C.grey)
    .setBorder(null, null, true, null, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
  const body = sh.getRange(h + 1, 2, 30, 15);
  body.setBackground('#FFFFFF').setFontSize(10);
  sh.getRange(h + 1, 6, 30, 1).setFontColor(C.grey).setFontSize(9);
  sh.getRange(h + 1, 7, 30, 9).setHorizontalAlignment('center');
  [7, 8, 11, 12, 14, 15].forEach(c => sh.getRange(h + 1, c, 30, 1).setNumberFormat('0'));
  sh.getRange(h + 1, 10, 30, 1).setNumberFormat('0%').setFontWeight('bold');
  for (let i = 0; i < 30; i += 2) sh.getRange(h + 1 + i, 2, 1, 15).setBackground('#FBFAFD');
  const rateRange = sh.getRange(h + 1, 10, 30, 1);
  sh.setConditionalFormatRules([SpreadsheetApp.newConditionalFormatRule()
    .setGradientMinpointWithValue('#FBE3E8', SpreadsheetApp.InterpolationType.NUMBER, '0')
    .setGradientMidpointWithValue('#FFF4D6', SpreadsheetApp.InterpolationType.NUMBER, '0.6')
    .setGradientMaxpointWithValue('#D4F0E0', SpreadsheetApp.InterpolationType.NUMBER, '1')
    .setRanges([rateRange]).build()]);

  sh.getRange(h + 32, 2).setValue('Patterns, not proof. Rates count the days you logged. Workouts count on any day against a weekly target.')
    .setFontSize(9).setFontColor(C.grey).setFontStyle('italic');
  sh.setFrozenRows(0);
}

function tile_(sh, row, col, color, label, valueF, subF, numFmt) {
  sh.setRowHeight(row, 26); sh.setRowHeight(row + 1, 42); sh.setRowHeight(row + 2, 24); sh.setRowHeight(row + 3, 14);
  const box = sh.getRange(row, col, 3, 3);
  box.setBackground('#FFFFFF').setHorizontalAlignment('center')
     .setBorder(true, true, true, true, false, false, C.line, SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(row, col, 1, 3).setBorder(true, null, null, null, null, null, color, SpreadsheetApp.BorderStyle.SOLID_THICK);
  sh.getRange(row, col, 1, 3).merge().setValue(label).setFontSize(9).setFontWeight('bold').setFontColor(color);
  const v = sh.getRange(row + 1, col, 1, 3).merge().setFormula(valueF).setFontSize(20).setFontWeight('bold').setFontColor(C.ink);
  if (numFmt) v.setNumberFormat(numFmt);
  sh.getRange(row + 2, col, 1, 3).merge().setFormula(subF).setFontSize(9).setFontColor(C.grey);
}

// Per item, per week: how many times done (from column AL) and its weekly target (after a gap column)
function buildWeekMatrices_(sh, nWeeks) {
  const done0 = 38, tgt0 = 38 + nWeeks + 1;
  const doneF = [], tgtF = [];
  for (let k = 1; k <= SLOTS; k++) {
    const r = k + 1, dRow = [], tRow = [];
    for (let i = 1; i <= nWeeks; i++) {
      const ws = `$Z$${i + 1}`;
      dRow.push(`=IF($B${r}="","",COUNTIFS(INDEX(Days!$H$2:$AK,0,$A${r}),1,Days!$D$2:$D,${ws}))`);
      tRow.push(`=IF(OR($B${r}="",$E${r}<>"Any",N($H${r})=0,$G${r}<>TRUE),0,ROUND(ARRAYFORMULA(LET(d,SEQUENCE(7,1,${ws}),` +
        `SUM(IF($F${r}="",d^0,IF(LEFT(LOWER($F${r}),4)="not ",1-ISNUMBER(SEARCH(TEXT(d,"mmm"),$F${r})),--ISNUMBER(SEARCH(TEXT(d,"mmm"),$F${r}))))))) /7*$H${r}))`);
    }
    doneF.push(dRow); tgtF.push(tRow);
  }
  sh.getRange(1, done0, 1, nWeeks).setValues([Array.from({ length: nWeeks }, (_, i) => `W${i + 1} done`)]);
  sh.getRange(1, tgt0, 1, nWeeks).setValues([Array.from({ length: nWeeks }, (_, i) => `W${i + 1} target`)]);
  sh.getRange(2, done0, SLOTS, nWeeks).setFormulas(doneF);
  sh.getRange(2, tgt0, SLOTS, nWeeks).setFormulas(tgtF);
}

// Weekly commitment % = daily habits (done ÷ due on logged days) + weekly-target items (done, capped at target)
function weekRate_(r, i, nWeeks) {
  const D = colL_(37 + i), T = colL_(38 + nWeeks + i);
  const dR = `$${D}$2:$${D}$31`, tR = `$${T}$2:$${T}$31`;
  return `=IF($Z${r}>TODAY(),"",IFERROR((SUMIFS(Days!$AQ$2:$AQ,Days!$D$2:$D,$Z${r})+ARRAYFORMULA(SUM(IF(${tR}>0,IF(${dR}<${tR},${dR},${tR}),0))))` +
    `/(SUMIFS(Days!$AR$2:$AR,Days!$D$2:$D,$Z${r})+SUM(${tR})),""))`;
}

// ============================================================
//  CLEAN – one tidy row per submission, newest first
// ============================================================
// Rebuilds the Clean formula, finding each column by its question title.
// waitFor: a header that should exist (waits briefly for Google to add it).
function rebuildClean_(ss, waitFor) {
  const resp = ss.getSheetByName('Responses');
  let head = [];
  for (let i = 0; i < 10; i++) {
    head = resp.getRange(1, 1, 1, resp.getLastColumn()).getValues()[0].map(String);
    if (!waitFor || head.indexOf(waitFor) >= 0) break;
    Utilities.sleep(1500);
    SpreadsheetApp.flush();
  }
  const col = title => {
    const i = head.indexOf(title);
    if (i < 0) throw new Error('Could not find the column "' + title + '" in the Responses tab. Did a form question get renamed?');
    return colL_(i + 1);
  };
  const R = c => `Responses!${c}2:${c}`;
  const tickCols = [col(MOVE_Q)]
    .concat(head.map((h, i) => (/tick what you did$/.test(h) ? colL_(i + 1) : null)).filter(Boolean));
  const ticks = tickCols.map(R).join('&" | "&');
  const rating = t => `IFERROR(VALUE(LEFT(${R(col(t))},1)),"")`;
  const num = t => `IF(${R(col(t))}="","",IFERROR(VALUE(${R(col(t))}),""))`;
  const txt = t => R(col(t));
  const ts = col('Timestamp'), dt = col('Date');

  const formula =
    '=IFERROR(ARRAYFORMULA(SORT(FILTER({' +
      `IF(${R(dt)}<>"",INT(${R(dt)}),INT(${R(ts)}-CutoffHour/24)),` +
      `${R(ts)},${ticks},` +
      `${rating('Mood')},${rating('Energy')},${rating('How satisfied am I with today?')},` +
      `${txt("One thing I'm grateful for today")},${txt('What did I do today that Future Me will thank me for?')},` +
      `${txt('Anything else worth remembering about today?')},` +
      `${num(SUN.words)},${num(SUN.social)},${num(SUN.books)},${num(SUN.events)},${num(SUN.practice)},${num(SUN.pages)},` +
      `${txt(SUN.win)},${txt(SUN.obstacle)},${txt(SUN.priority)}` +
    `},${R(ts)}<>""),2,FALSE)),"")`;
  ss.getSheetByName('Clean').getRange('A2').setFormula(formula);
}

// ============================================================
//  WEEKLY VIEW  (built by buildDashboard as the 📅 Week tab)
// ============================================================
const WEEK = '📅 Week';

function buildWeekTab_(ss, nWeeks, itemRow1) {
  const old = ss.getSheetByName(WEEK);
  if (old) ss.deleteSheet(old);

  // Week picker list in Calc!AJ
  const calc = ss.getSheetByName('Calc');
  ensureSize_(calc, Math.max(calc.getMaxRows(), nWeeks + 5), 36);
  calc.getRange('AJ1:AJ3').setValues([['Week picker'], ['This week'], ['Last week']]);
  calc.getRange(4, 36, nWeeks, 1).setFormulas(
    Array.from({ length: nWeeks }, (_, i) => [`="Week ${i + 1} · "&TEXT($Z${i + 2},"d mmm")`]));

  // How many habits are active right now (sets how many grid rows to style)
  const st = ss.getSheetByName('Settings');
  const items = st.getRange(itemRow1, 3, SLOTS, 7).getValues().filter(r => r[0] !== '' && r[6] === true).length;
  const nRows = items + 2;

  const sh = ss.insertSheet(WEEK);
  const lastRow = 60 + nRows;
  ensureSize_(sh, lastRow, 16);
  sh.setHiddenGridlines(true);
  sh.setTabColor(C.teal);
  sh.getRange(1, 1, lastRow, 16).setBackground(C.bg).setFontFamily('Poppins').setFontColor(C.ink).setVerticalAlignment('middle');

  // Columns: A gap · B labels · C,D hidden helpers · E–K Mon–Sun · L gap · M,N summary · O gap · P hidden
  sh.setColumnWidth(1, 16); sh.setColumnWidth(2, 200);
  for (let c = 5; c <= 11; c++) sh.setColumnWidth(c, 74);
  sh.setColumnWidth(12, 16); sh.setColumnWidth(13, 100); sh.setColumnWidth(14, 100); sh.setColumnWidth(15, 16);
  sh.hideColumns(3, 2);
  sh.hideColumns(16);

  // Hidden helpers: P2 week start · P3 days elapsed · P4 previous week start · P5 Sunday
  sh.getRange('P2:P5').setFormulas([
    [`=LET(t,TODAY()-WEEKDAY(TODAY(),3),s,$B$4,IF(s="Last week",t-7,IF(s="This week",t,IFERROR(INDEX(Calc!$Z$2:$Z$${nWeeks + 1},MATCH(s,Calc!$AJ$4:$AJ$${nWeeks + 3},0)),t))))`],
    ['=MAX(0,MIN(7,TODAY()-$P$2+1))'],
    ['=$P$2-7'],
    ['=$P$2+6'],
  ]);

  // Header
  sh.setRowHeight(1, 16);
  sh.getRange('B2:N2').merge().setValue('WEEKLY VIEW').setFontSize(26).setFontWeight('bold');
  sh.setRowHeight(2, 48);
  sh.getRange('B3:N3').merge().setFormula(
    '=TEXT($P$2,"ddd d mmm")&" → "&TEXT($P$5,"ddd d mmm yyyy")' +
    '&IFERROR("   ·   Week "&(($P$2-(INT(StartDate)-WEEKDAY(INT(StartDate),3)))/7+1)&" of "&COUNTA(Calc!$Y$2:$Y$40),"")')
    .setFontSize(11).setFontColor(C.grey);
  sh.setRowHeight(4, 34);
  sh.getRange('B4').setValue('This week')
    .setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(calc.getRange(2, 36, nWeeks + 2, 1), true).setAllowInvalid(false).build())
    .setBackground('#FFFFFF').setFontWeight('bold').setFontColor(C.purple).setHorizontalAlignment('center')
    .setBorder(true, true, true, true, false, false, C.purple, SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange('E4:N4').merge().setValue('← pick any week from the dropdown').setFontSize(9).setFontColor(C.grey).setFontStyle('italic');
  sh.setRowHeight(5, 18);

  // Tiles
  const wk = '$P$2', pw = '$P$4';
  const col = name => `INDEX(Days!$H$2:$AK,0,MATCH("${name}",Calc!$B$2:$B$31,0))`;
  const rate = w => `IFERROR(XLOOKUP(${w},Calc!$Z$2:$Z$${nWeeks + 1},Calc!$AA$2:$AA$${nWeeks + 1}),"")`;
  tileN_(sh, 6, 2, 1, C.purple, 'DAYS LOGGED',
    `=COUNTIFS(Days!$D$2:$D,${wk},Days!$F$2:$F,1)&" / "&$P$3`,
    `=IF($P$3<7,"so far this week","this week")`);
  tileN_(sh, 6, 5, 3, C.teal, 'COMMITMENT RATE',
    `=IF(${rate(wk)}="","—",${rate(wk)})`,
    `="Last week "&IF(${rate(pw)}="","—",TEXT(${rate(pw)},"0%"))`, '0%');
  tileN_(sh, 6, 8, 4, C.coral, 'WORKOUTS 💪',
    `=IFERROR(COUNTIFS(${col('Workout')},1,Days!$D$2:$D,${wk})&" / "&XLOOKUP("Workout",Calc!$B$2:$B$31,Calc!$H$2:$H$31),"—")`,
    `=IFERROR("Last week "&COUNTIFS(${col('Workout')},1,Days!$D$2:$D,${pw}),"")`);
  tileN_(sh, 6, 13, 2, C.pink, 'LANGUAGE 🗣️',
    `=IFERROR(COUNTIFS(${col('Language')},1,Days!$D$2:$D,${wk})&" / "&$P$3&" days","—")`,
    `=IFERROR("Current streak "&XLOOKUP("Language",Calc!$B$2:$B$31,Calc!$L$2:$L$31)&" 🔥","")`);

  // Day headers helper
  const dayHeader = row => {
    sh.getRange(row, 5, 1, 7).setFormulas([Array.from({ length: 7 }, (_, i) => `=$P$2+${i}`)])
      .setNumberFormat('ddd d').setFontWeight('bold').setFontSize(10).setHorizontalAlignment('center');
  };
  const section = (row, text) => sh.getRange(row, 2).setValue(text).setFontSize(10).setFontWeight('bold').setFontColor(C.grey);

  // How I felt
  section(10, 'HOW I FELT');
  dayHeader(11);
  sh.getRange('M11:N11').setValues([['Average', 'Shape']]).setFontWeight('bold').setFontSize(10).setHorizontalAlignment('center');
  const ratings = [['😊  Mood', 'AL'], ['⚡  Energy', 'AM'], ['🌟  Satisfaction', 'AN'], ['✨  Day score', 'AO']];
  ratings.forEach(([label, src], i) => {
    const r = 12 + i;
    sh.getRange(r, 2).setValue(label).setFontWeight('bold');
    sh.getRange(r, 5, 1, 7).setFormulas([Array.from({ length: 7 }, (_, d) =>
      `=IFERROR(INDEX(Days!$${src}$2:$${src},MATCH(${colL_(5 + d)}$11,Days!$A$2:$A,0)),"")`)]);
    sh.getRange(r, 13).setFormula(`=IFERROR(AVERAGE(E${r}:K${r}),"")`).setNumberFormat('0.0');
    sh.getRange(r, 14).setFormula(`=IFERROR(SPARKLINE(E${r}:K${r},{"charttype","line";"ymin",1;"ymax",5;"color","${C.purple}";"linewidth",2}),"")`);
  });
  sh.getRange(12, 5, 3, 7).setNumberFormat('0');
  sh.getRange(15, 5, 1, 7).setNumberFormat('0.0');
  const feel = sh.getRange(11, 2, 5, 13);
  sh.getRange(12, 2, 4, 13).setBackground('#FFFFFF');
  feel.setBorder(true, true, true, true, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(12, 5, 4, 10).setHorizontalAlignment('center');
  for (let r = 11; r <= 15; r++) sh.setRowHeight(r, 30);

  // Habits grid
  const g0 = 18, g1 = g0 + 1, gEnd = g1 + nRows - 1;
  section(17, 'HABITS & COMMITMENTS');
  dayHeader(g0);
  sh.getRange(g0, 13, 1, 2).setValues([['This week', 'Last week']]).setFontWeight('bold').setFontSize(10).setHorizontalAlignment('center');
  sh.getRange(g1, 2).setFormula('=IFERROR(FILTER(Calc!$P$2:$P$31,Calc!$B$2:$B$31<>"",Calc!$G$2:$G$31=TRUE),"")');
  sh.getRange(g1, 3).setFormula('=IFERROR(FILTER(Calc!$A$2:$A$31,Calc!$B$2:$B$31<>"",Calc!$G$2:$G$31=TRUE),"")');
  sh.getRange(g1, 4).setFormula('=IFERROR(FILTER(Calc!$E$2:$E$31,Calc!$B$2:$B$31<>"",Calc!$G$2:$G$31=TRUE),"")');
  const grid = [];
  for (let r = g1; r <= gEnd; r++) {
    const row = [];
    for (let d = 0; d < 7; d++) {
      const c = colL_(5 + d);
      row.push(`=IF($C${r}="","",IFERROR(LET(v,INDEX(Days!$H$2:$AK,MATCH(${c}$${g0},Days!$A$2:$A,0),$C${r}),` +
        `IF(v=1,"✓",IF(v="m",IF($D${r}="Any","","–"),IF(v=0,IF($D${r}="Any","·","✗"),"")))),""))`);
    }
    grid.push(row);
  }
  sh.getRange(g1, 5, nRows, 7).setFormulas(grid);
  const tally = (r, w) => {
    const it = `INDEX(Days!$H$2:$AK,0,$C${r})`;
    const done = `COUNTIFS(${it},1,Days!$D$2:$D,${w})`;
    const due = `(${done}+COUNTIFS(${it},0,Days!$D$2:$D,${w})+COUNTIFS(${it},"m",Days!$D$2:$D,${w}))`;
    const T1 = colL_(38 + nWeeks + 1), Tn = colL_(38 + 2 * nWeeks);
    const tgt = `IFERROR(INDEX(Calc!$${T1}$2:$${Tn}$31,$C${r},MATCH(${w},Calc!$Z$2:$Z$${nWeeks + 1},0)),0)`;
    return `=IF($C${r}="","",IF($D${r}="Any",IF(N(${tgt})=0,IF(${done}>0,${done}&"",""),${done}&" / "&${tgt}),IF(${due}=0,"",${done}&" / "&${due})))`;
  };
  const tallies = [];
  for (let r = g1; r <= gEnd; r++) tallies.push([tally(r, wk), tally(r, pw)]);
  sh.getRange(g1, 13, nRows, 2).setFormulas(tallies);

  sh.getRange(g1, 2, nRows, 13).setBackground('#FFFFFF');
  for (let i = 1; i < nRows; i += 2) sh.getRange(g1 + i, 2, 1, 13).setBackground('#FBFAFD');
  sh.getRange(g1, 5, nRows, 7).setHorizontalAlignment('center').setFontSize(13).setFontWeight('bold');
  sh.getRange(g1, 13, nRows, 2).setHorizontalAlignment('center').setFontColor(C.grey);
  sh.getRange(g0, 2, nRows + 1, 13).setBorder(true, true, true, true, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
  for (let r = g0; r <= gEnd; r++) sh.setRowHeight(r, 28);
  sh.getRange(gEnd + 1, 2).setValue('✓ done   ✗ not done   – not logged   · no workout   blank = not scheduled that day')
    .setFontSize(9).setFontColor(C.grey).setFontStyle('italic');

  // Journal
  const j0 = gEnd + 4;
  section(j0 - 1, 'JOURNAL');
  sh.getRange(j0, 2, 1, 13).setBackground('#FFFFFF').setFontWeight('bold').setFontSize(10);
  sh.getRange(j0, 2).setValue('Day');
  sh.getRange(j0, 5, 1, 3).merge().setValue('Grateful for');
  sh.getRange(j0, 8, 1, 4).merge().setValue('Future Me will thank me for');
  sh.getRange(j0, 13, 1, 2).merge().setValue('Anything else');
  for (let i = 0; i < 7; i++) {
    const r = j0 + 1 + i;
    const pick = src => `=IFERROR(INDEX(Days!$${src}$2:$${src},MATCH($P$2+${i},Days!$A$2:$A,0)),"")`;
    sh.getRange(r, 2).setFormula(`=TEXT($P$2+${i},"dddd d mmm")`).setFontWeight('bold');
    sh.getRange(r, 5, 1, 3).merge().setFormula(pick('AY'));
    sh.getRange(r, 8, 1, 4).merge().setFormula(pick('AZ'));
    sh.getRange(r, 13, 1, 2).merge().setFormula(pick('BA'));
    sh.setRowHeight(r, 64);
  }
  const jr = sh.getRange(j0 + 1, 2, 7, 13);
  jr.setBackground('#FFFFFF').setWrap(true).setVerticalAlignment('top').setFontSize(9);
  for (let i = 1; i < 7; i += 2) sh.getRange(j0 + 1 + i, 2, 1, 13).setBackground('#FBFAFD');
  sh.getRange(j0, 2, 8, 13).setBorder(true, true, true, true, null, true, C.line, SpreadsheetApp.BorderStyle.SOLID);

  // Sunday review
  const s0 = j0 + 10;
  section(s0 - 1, 'SUNDAY REVIEW');
  const sun = src => `INDEX(Days!$${src}$2:$${src},MATCH($P$5,Days!$A$2:$A,0))`;
  const reviewTile = (col, ncols, color, label, src) => {
    const mg = r => (ncols > 1 ? sh.getRange(r, col, 1, ncols).merge() : sh.getRange(r, col));
    mg(s0).setValue(label).setFontSize(9).setFontWeight('bold').setFontColor(color)
      .setBorder(true, null, null, null, null, null, color, SpreadsheetApp.BorderStyle.SOLID_THICK);
    mg(s0 + 1)
      .setFormula(`=IF($P$5>TODAY(),"Comes on Sunday",IFERROR(IF(${sun(src)}="","Not filled in",${sun(src)}),"Not filled in"))`)
      .setWrap(true).setVerticalAlignment('top').setFontSize(10);
    sh.getRange(s0, col, 2, ncols).setBackground('#FFFFFF')
      .setBorder(null, true, true, true, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
  };
  reviewTile(2, 1, C.gold, '🏆 BIGGEST WIN', 'BB');
  reviewTile(5, 4, C.coral, '🚧 WHAT GOT IN MY WAY', 'BC');
  reviewTile(9, 6, C.purple, '🎯 #1 PRIORITY NEXT WEEK', 'BD');
  sh.setRowHeight(s0, 26); sh.setRowHeight(s0 + 1, 64);
  sh.getRange(s0 + 2, 2, 1, 13).merge().setFormula(
    `=IFERROR(IF($P$5>TODAY(),"",` +
    `"📸 Followers "&IF(N(${sun('AT')})>0,TEXT(${sun('AT')},"#,##0"),"—")` +
    `&"     📚 Books "&N(${sun('AU')})&"     🎟️ Events "&N(${sun('AV')})&"     🎯 Practice "&N(${sun('AW')})` +
    `&"     📖 Pages "&N(${sun('AX')})),"")`)
    .setFontSize(10).setFontColor(C.grey);
  sh.setRowHeight(s0 + 2, 30);

  // Colour rules
  const gridRange = sh.getRange(g1, 5, nRows, 7);
  const fill = (text, bg, fg) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text)
    .setBackground(bg).setFontColor(fg).setRanges([gridRange]).build();
  const todayRule = row => SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(`=E$${row}=TODAY()`)
    .setBackground('#EEEAF8').setFontColor(C.purple).setRanges([sh.getRange(row, 5, 1, 7)]).build();
  sh.setConditionalFormatRules([
    fill('✓', '#D4F0E0', '#2E7D5B'),
    fill('✗', '#FBE3E8', '#C0506A'),
    fill('–', '#F1F1F4', '#AAAAAA'),
    SpreadsheetApp.newConditionalFormatRule()
      .setGradientMinpointWithValue('#FBE3E8', SpreadsheetApp.InterpolationType.NUMBER, '1')
      .setGradientMidpointWithValue('#FFF4D6', SpreadsheetApp.InterpolationType.NUMBER, '3')
      .setGradientMaxpointWithValue('#D4F0E0', SpreadsheetApp.InterpolationType.NUMBER, '5')
      .setRanges([sh.getRange(12, 5, 4, 7)]).build(),
    todayRule(11),
    todayRule(g0),
  ]);
}

function tileN_(sh, row, col, ncols, color, label, valueF, subF, numFmt) {
  sh.setRowHeight(row, 26); sh.setRowHeight(row + 1, 42); sh.setRowHeight(row + 2, 24); sh.setRowHeight(row + 3, 14);
  sh.getRange(row, col, 3, ncols).setBackground('#FFFFFF').setHorizontalAlignment('center')
    .setBorder(true, true, true, true, false, false, C.line, SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(row, col, 1, ncols).setBorder(true, null, null, null, null, null, color, SpreadsheetApp.BorderStyle.SOLID_THICK);
  const m = r => (ncols > 1 ? sh.getRange(r, col, 1, ncols).merge() : sh.getRange(r, col));
  m(row).setValue(label).setFontSize(9).setFontWeight('bold').setFontColor(color);
  const v = m(row + 1).setFormula(valueF).setFontSize(20).setFontWeight('bold').setFontColor(C.ink);
  if (numFmt) v.setNumberFormat(numFmt);
  m(row + 2).setFormula(subF).setFontSize(9).setFontColor(C.grey);
}

// ============================================================
//  FILL-INS: tick habits by hand for days you didn't log
//  (setupTracker adds this tab for you. Afterwards just type in the ✏️ Fill-ins tab.)
// ============================================================
const FILL = '✏️ Fill-ins';

function addFillIns() {
  const ss = getSS_();
  const ir = findItemRow_(ss);
  let sh = ss.getSheetByName(FILL);
  const isNew = !sh;
  if (isNew) sh = ss.insertSheet(FILL);
  ensureSize_(sh, 500, 8);
  sh.setHiddenGridlines(true);
  sh.setTabColor(C.gold);
  sh.getRange(1, 1, 500, 8).setBackground(C.bg).setFontFamily('Poppins').setFontColor(C.ink).setVerticalAlignment('middle');
  [16, 130, 130, 200, 300, 16].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.hideColumns(7, 2);

  sh.setRowHeight(1, 16);
  sh.getRange('B2:E2').merge().setValue('FILL-INS').setFontSize(26).setFontWeight('bold');
  sh.setRowHeight(2, 48);
  sh.getRange('B3:E3').merge()
    .setValue('Did something but didn\'t log the day? Add it here and it counts, streaks included. One row per habit. ' +
      'Leave "To" blank for a single day, or fill it in for a run of days.')
    .setWrap(true).setFontSize(10).setFontColor(C.grey);
  sh.setRowHeight(3, 40);
  sh.getRange('B5:E5').setValues([['From', 'To (optional)', 'Habit', 'Note']])
    .setFontWeight('bold').setFontSize(10).setBackground('#FFFFFF')
    .setBorder(true, true, true, true, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID)
    .setBorder(true, null, null, null, null, null, C.gold, SpreadsheetApp.BorderStyle.SOLID_THICK);

  const body = sh.getRange('B6:E200');
  body.setBackground('#FFFFFF').setFontSize(10);
  for (let r = 7; r <= 200; r += 2) sh.getRange(r, 2, 1, 4).setBackground('#FBFAFD');
  const dateRule = SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false)
    .setHelpText('Type a date, e.g. 24/10/2026, or double-click for a calendar').build();
  sh.getRange('B6:C200').setDataValidation(dateRule).setNumberFormat('ddd d mmm yyyy').setHorizontalAlignment('center');
  sh.getRange('D6:D200').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInRange(ss.getSheetByName('Settings').getRange(ir, 3, SLOTS, 1), true).setAllowInvalid(false).build());
  // hidden helpers: G = From (whole day), H = To (whole day; same as From if blank)
  sh.getRange('G6:H6').setFormulas([['=ARRAYFORMULA(IF(B6:B="","",INT(B6:B)))',
    '=ARRAYFORMULA(IF(B6:B="","",INT(IF(C6:C="",B6:B,C6:C))))']]);

  rebuildDayItems_(ss);
  buildDashboard();
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(3);
  Logger.log('Fill-ins ready ✅  Add rows in the ✏️ Fill-ins tab whenever you need to.');
}

// Rewrites the Days habit columns (H–AK) so they count form ticks OR fill-ins.
function rebuildDayItems_(ss) {
  const ir = findItemRow_(ss);
  const sh = ss.getSheetByName('Days');
  const F = `'${FILL}'`;
  for (let k = 1; k <= SLOTS; k++) {
    const r = ir + k - 1, col = colL_(7 + k);
    const S = c => `Settings!$${c}$${r}`;
    const active = `(${S('C')}<>"")*(${S('I')}=TRUE)`;
    const dayOK = `IF(OR(${S('F')}="Daily",${S('F')}="Any"),1,--ISNUMBER(SEARCH($C2:$C,${S('F')})))`;
    const mon = `ISNUMBER(SEARCH(TEXT($A2:$A,"mmm"),${S('G')}))`;
    const monthOK = `IF(${S('G')}="",1,IF(LEFT(LOWER(${S('G')}),4)="not ",1-${mon},--${mon}))`;
    const done = `--REGEXMATCH(LOWER($G2:$G),LOWER(${S('E')}))`;
    const filled = `(COUNTIFS(${F}!$G$6:$G,"<="&$A2:$A,${F}!$H$6:$H,">="&$A2:$A,${F}!$D$6:$D,${S('C')})>0)`;
    sh.getRange(col + '2').setFormula(
      `=ARRAYFORMULA(IF($A2:$A="","",IF(${active}*${dayOK}*${monthOK}=0,"",IF(${filled},1,` +
      `IF($F2:$F<>1,IF(${S('F')}="Any","","m"),${done})))))`);
  }
}
// ============================================================
//  📡 FEED – a tiny, shareable summary for Make Your Own University
// ============================================================
//  Key/value rows with counts only, so it is safe to publish this one tab to the web.
//  The tab is kept (never deleted) when the dashboard is rebuilt, so a published link keeps working.
const FEED = '📡 Feed';

function buildFeed_(ss) {
  let sh = ss.getSheetByName(FEED);
  if (!sh) {
    sh = ss.insertSheet(FEED);
    ss.setActiveSheet(sh);
    ss.moveActiveSheet(ss.getNumSheets());
  }
  sh.clear();
  ensureSize_(sh, 20, 3);
  sh.setTabColor(C.teal);
  const weekStart = 'TODAY()-WEEKDAY(TODAY(),3)';
  const rows = [
    ['key', 'value'],
    ['day', '=Calc!$R$2'],
    ['total_days', '=Calc!$R$3'],
    ['logged_this_week', `=COUNTIFS(Days!$F$2:$F,1,Days!$D$2:$D,${weekStart})`],
    ['days_this_week', `=IF(Calc!$R$2=0,0,MIN(7,TODAY()-MAX(INT(StartDate),${weekStart})+1))`],
  ];
  FEED_STREAKS.forEach(name => rows.push([
    'streak:' + name,
    `=IFERROR(N(XLOOKUP("${name}",Calc!$B$2:$B$31,Calc!$L$2:$L$31)),0)`,
  ]));
  sh.getRange(1, 1, rows.length, 2).setValues(rows.map(r => [r[0], '']));
  sh.getRange(2, 2, rows.length - 1, 1).setFormulas(rows.slice(1).map(r => [r[1]]));
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.getRange(2, 2, rows.length - 1, 1).setNumberFormat('0');
  sh.getRange(rows.length + 2, 1).setValue(
    'Counts only. To show these in Make Your Own University: File → Share → Publish to web → choose this tab only → CSV.')
    .setFontColor('#888888').setFontStyle('italic');
  sh.setColumnWidth(1, 180);
}
