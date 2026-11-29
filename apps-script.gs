// HQ sync. Paste into script.google.com, change TOKEN, deploy as Web app.
const TOKEN = 'CHANGE-THIS-TO-YOUR-SECRET-CODE';

function ss_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('SSID');
  if (id) return SpreadsheetApp.openById(id);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const again = p.getProperty('SSID');
    if (again) return SpreadsheetApp.openById(again);
    const s = SpreadsheetApp.create('HQ Data');
    p.setProperty('SSID', s.getId());
    return s;
  } finally { lock.releaseLock(); }
}
// Read-only: events from your main Google calendar, from..to as yyyy-MM-dd (to is exclusive).
function events_(from, to) {
  const cal = CalendarApp.getDefaultCalendar(), tz = cal.getTimeZone();
  const f = (d, p) => Utilities.formatDate(d, tz, p);
  return cal.getEvents(new Date(from + 'T00:00:00+07:00'), new Date(to + 'T00:00:00+07:00')).map(ev => {
    const a = ev.isAllDayEvent();
    return {
      id: ev.getId(), t: ev.getTitle(), a: a ? '1' : '0', loc: ev.getLocation() || '',
      s: a ? f(ev.getAllDayStartDate(), 'yyyy-MM-dd') : f(ev.getStartTime(), 'yyyy-MM-dd HH:mm'),
      e: a ? f(new Date(ev.getAllDayEndDate().getTime() - 1), 'yyyy-MM-dd') : f(ev.getEndTime(), 'yyyy-MM-dd HH:mm')
    };
  });
}
function sh_(n) { const s = ss_(); return s.getSheetByName(n) || s.insertSheet(n); }
function read_(n) {
  const v = sh_(n).getDataRange().getValues();
  if (v.length < 2) return [];
  const h = v[0];
  return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = String(r[i]); }); return o; });
}
// Keeps two safety copies of a tab before it is overwritten: "_bak_<name>" (refreshed at most every
// 10 minutes, so a bad save can be undone) and "_day_<name>" (the state at the first save of each day).
// Copies are made inside Google Sheets (copyTo), which is far faster than reading and rewriting the data.
function backup_(n) {
  if (n.indexOf('_bak_') === 0 || n.indexOf('_day_') === 0) return;
  const s = ss_().getSheetByName(n);
  if (!s || s.getLastRow() < 2) return;
  const p = PropertiesService.getScriptProperties(), now = Date.now();
  const copy = (name) => { const b = sh_(name); b.clear(); s.getDataRange().copyTo(b.getRange(1, 1), { contentsOnly: true }); };
  const kb = 'bak_' + n;
  if (now - Number(p.getProperty(kb) || 0) > 10 * 60000) { copy('_bak_' + n); p.setProperty(kb, String(now)); }
  const kd = 'day_' + n, today = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  if (p.getProperty(kd) !== today) { copy('_day_' + n); p.setProperty(kd, today); }
}
// Writes the new rows over the old ones, then clears whatever is left below or to the right.
// The tab is never empty in between, so reads do not need to wait for a save to finish.
function write_(n, rows) {
  backup_(n);
  const s = sh_(n);
  if (!rows.length) { s.clear(); return; }
  const h = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const out = [h].concat(rows.map(r => h.map(k => r[k] == null ? '' : String(r[k]))));
  const g = s.getRange(1, 1, out.length, h.length);
  g.setNumberFormat('@'); g.setValues(out);
  const lr = s.getLastRow(), lc = s.getLastColumn();
  if (lr > out.length) s.getRange(out.length + 1, 1, lr - out.length, Math.max(lc, h.length)).clearContent();
  if (lc > h.length) s.getRange(1, h.length + 1, out.length, lc - h.length).clearContent();
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e) {
  try {
    if (e.parameter.token !== TOKEN) return json_({ error: 'token' });
    if (e.parameter.name === '_info') return json_({ rows: [{ id: ss_().getId(), url: ss_().getUrl(), v: 2 }] });
    if (e.parameter.name === '_rec') return json_(recs_());
    if (e.parameter.name === '_waudio') return json_(waudio_());
    if (e.parameter.name === '_file') return json_(file_(e.parameter.id, Number(e.parameter.part) || 0));
    if (e.parameter.name === 'events') return json_({ rows: events_(e.parameter.from, e.parameter.to) });
    // Reads never wait for the lock: saves overwrite in place, so a tab is never empty mid-save.
    return json_({ rows: read_(e.parameter.name) });
  } catch (err) { return json_({ error: 'server', message: String(err) }); }
}
function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad-request' }); }
  if (b.token !== TOKEN) return json_({ error: 'token' });
  if (b.action === 'event') {
    // Add a meeting: default 2 hours on your main calendar (AJ Jonathan).
    const st = new Date(b.date + 'T' + b.time + ':00+07:00');
    CalendarApp.getDefaultCalendar().createEvent(b.title, st, new Date(st.getTime() + (b.minutes || 120) * 60000));
    return json_({ ok: true });
  }
  if (b.action === 'genealogyPreview') return json_(genPreview_(b));
  if (b.action === 'genealogyWrite') return json_(genWrite_(b));
  if (typeof b.name !== 'string' || !b.name || !Array.isArray(b.rows)) return json_({ error: 'bad-request' });
  try {
    ss_(); // make sure the sheet exists before taking the lock
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      // Never let an empty write wipe a tab that still has data (a safety copy is kept either way).
      const cur = ss_().getSheetByName(b.name);
      const had = cur ? Math.max(cur.getLastRow() - 1, 0) : 0;
      if (!b.rows.length && had >= 2 && !b.force) return json_({ error: 'empty-refused', had: had });
      write_(b.name, b.rows);
    } finally { lock.releaseLock(); }
    return json_({ ok: true });
  } catch (err) { return json_({ error: 'server', message: String(err) }); }
}

// Habit reminders: each habit with a time becomes a 15-minute event on a calendar called
// "HQ Habits" for the next 7 days, with a popup at start time. Only changes are written.
function syncHabits() {
  const tz = 'Asia/Jakarta', f = (d, p) => Utilities.formatDate(d, tz, p);
  const cals = CalendarApp.getCalendarsByName('HQ Habits');
  const cal = cals.length ? cals[0] : CalendarApp.createCalendar('HQ Habits');
  ss_();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let all; try { all = read_('habits'); } finally { lock.releaseLock(); }
  if (!all.length) return; // empty or unreadable tab: leave the calendar alone, never delete events
  const habits = all.filter(h => h.name && h.time);
  const want = {};
  for (let i = 0; i < 7; i++) {
    const day = new Date(Date.now() + i * 864e5), ds = f(day, 'yyyy-MM-dd'), wd = Number(f(day, 'u'));
    habits.forEach(h => {
      const x = String(h.days || '').toLowerCase().replace(/\s/g, '');
      if (x && x !== 'daily' && x !== 'setiap hari' && x.split(',').indexOf(String(wd)) < 0) return;
      const tm = String(h.time).replace('.', ':').padStart(5, '0');
      want[(h.id || h.name) + '|' + ds] = { title: h.name, start: new Date(ds + 'T' + tm + ':00+07:00'), sig: h.name + '|' + tm };
    });
  }
  const from = new Date(Date.now() - 864e5), to = new Date(Date.now() + 9 * 864e5), have = {};
  cal.getEvents(from, to).forEach(ev => {
    const k = ev.getTag('k'), sig = ev.getTag('sig');
    if (k && want[k] && want[k].sig === sig && !have[k]) have[k] = true; else ev.deleteEvent();
  });
  Object.keys(want).forEach(k => {
    if (have[k]) return;
    const w = want[k];
    if (w.start.getTime() < Date.now() - 36e5) return;
    const ev = cal.createEvent(w.title, w.start, new Date(w.start.getTime() + 15 * 60000));
    ev.setTag('k', k); ev.setTag('sig', w.sig); ev.removeAllReminders(); ev.addPopupReminder(0);
  });
}
// Run once from the editor: asks for permissions and schedules syncHabits every hour.
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncHabits').timeBased().everyHours(1).create();
  syncHabits();
}

// ---- Library and Recordings: sends one 3 MB piece of a file from the Drive folders below ----
const EBOOKS_FOLDER = '1gJu91UUigdbea4N9M51dfzsTYOVUMw0E';
const RECORDINGS_FOLDER = '1pqRUoKIHG8eKSQWMWPq1o-Syu2Wvxcv1'; // Drive folder "Meeting Recordings"
const WORSHIP_FOLDER = '1GB7LzZhbEDTtemT2xV-390AMdqeUWBPG'; // Drive folder "Worship Audio" (Worship app)
function inFolders_(f) {
  const ps = f.getParents();
  while (ps.hasNext()) { const id = ps.next().getId(); if (id === EBOOKS_FOLDER || id === RECORDINGS_FOLDER || id === WORSHIP_FOLDER) return true; }
  return false;
}
function file_(id, part) {
  const f = DriveApp.getFileById(id);
  if (!inFolders_(f)) return { error: 'not-in-folder' };
  const size = f.getSize(), CH = 3 * 1024 * 1024, n = Math.max(1, Math.ceil(size / CH));
  if (part < 0 || part >= n) return { error: 'bad-request' };
  const a = part * CH, b = Math.min(size, a + CH) - 1;
  const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media',
    { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + a + '-' + b }, muteHttpExceptions: true });
  const c = r.getResponseCode();
  if (c >= 300) return { error: 'server', message: 'Drive answered ' + c };
  if (c === 200 && n > 1) return { error: 'server', message: 'Drive ignored the range' };
  return { n: n, part: part, size: size, mime: f.getMimeType(), data: Utilities.base64Encode(r.getContent()) };
}
// Lists the audio and video files in the "Meeting Recordings" folder, newest first.
function recs_() {
  const folder = DriveApp.getFolderById(RECORDINGS_FOLDER), it = folder.getFiles(), out = [];
  while (it.hasNext()) {
    const f = it.next(), m = f.getMimeType(), nm = f.getName();
    if (/^(audio|video)\//.test(m) || /\.(m4a|mp3|mp4|wav|aac|mov|caf|m4v)$/i.test(nm))
      out.push({ id: f.getId(), name: nm, size: f.getSize(), mime: m, ts: f.getDateCreated().getTime() });
  }
  out.sort((a, b) => b.ts - a.ts);
  return { rows: out, folder: folder.getUrl() };
}
// Worship app: lists the audio files in "Worship Audio", by name.
function waudio_() {
  const folder = DriveApp.getFolderById(WORSHIP_FOLDER), it = folder.getFiles(), out = [];
  while (it.hasNext()) {
    const f = it.next(), m = f.getMimeType(), nm = f.getName();
    if (/^audio\//.test(m) || /\.(m4a|mp3|wav|aac|caf|flac|ogg)$/i.test(nm))
      out.push({ id: f.getId(), name: nm, size: f.getSize(), mime: m, ts: f.getLastUpdated().getTime() });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return { rows: out, folder: folder.getUrl() };
}
// Run this once in the Apps Script editor to give the script permission to read Drive.
function authDrive() { DriveApp.getFolderById(EBOOKS_FOLDER).getName(); DriveApp.getFolderById(RECORDINGS_FOLDER).getName(); DriveApp.getFolderById(WORSHIP_FOLDER).getName(); }

/* =====================================================================
   Genealogy PDF upload (Monitoring > Upload PDF).
   Two POST actions: "genealogyPreview" reads the PDF and returns rows, writes nothing.
   "genealogyWrite" appends the previewed rows after the last used row of teamdata.
   Never overwrites or deletes teamdata rows. Needs the Drive API advanced service
   (Services > Drive API) for the PDF to text step.
   ===================================================================== */
const GEN_SHEET_ID = '1KgBUiaKvBqOBEz-QFHaAoFfofdjNrH4XthGyaU2dVK0'; // HQ Data, used only as a safety check
const GEN_TAB = 'teamdata';
const GEN_HEADER = ['type', 'period', 'scope', 'value', 'note'];
const GEN_TZ = 'Asia/Jakarta';
const GEN_MIN_MEMBERS = 3;
const GEN_MAX_MEMBERS = 400;
const GEN_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const GEN_MONTH_FULL = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const GEN_TITLES = ['Brand Representative','Presidential Diamond','Triple Diamond','Double Diamond','Blue Diamond','Diamond','Sapphire','Emerald','Ruby','Platinum','Gold','Silver','Lapis','Jade','Pearl','Bronze','Executive','Crown'];

function genSheet_() {
  const s = ss_();
  if (s.getId() !== GEN_SHEET_ID) throw new Error('This script is connected to a different spreadsheet than HQ Data, so nothing was done.');
  const sh = s.getSheetByName(GEN_TAB);
  if (!sh) throw new Error('The tab "' + GEN_TAB + '" was not found in HQ Data.');
  const h = sh.getLastRow() >= 1 ? sh.getRange(1, 1, 1, 5).getValues()[0].map(v => String(v).trim().toLowerCase()) : [];
  if (h.join('|') !== GEN_HEADER.join('|')) throw new Error('The first row of teamdata does not look as expected (' + h.join(', ') + '), so nothing was done.');
  return sh;
}

// POST {token, action:'genealogyPreview', pdf:<base64>, name, date:'yyyy-MM-dd', time:'HH:mm'}
function genPreview_(b) {
  try {
    const base64 = String(b.pdf || ''), asofDate = String(b.date || ''), asofTime = String(b.time || '');
    if (!base64) throw new Error('No file received. Please choose the Genealogy PDF again.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(asofDate)) throw new Error('Please enter a valid as-of date.');
    if (!/^\d{2}:\d{2}$/.test(asofTime)) throw new Error('Please enter a valid as-of time.');
    if (base64.length > 14000000) throw new Error('This file is too large (over about 10 MB). Please upload the original Genealogy PDF.');
    const sheet = genSheet_();
    const data = genReadSheet_(sheet);
    const conflict = genFindConflict_(data, asofDate);
    if (conflict) return { ok: false, code: 'duplicate', message: conflict };
    const text = genPdfToText_(base64, b.name);
    const parsed = genParsePdfText_(text);
    if (parsed.error) throw new Error(parsed.error);
    const prevCount = genPreviousSnapCount_(data);
    if (prevCount > 0 && (parsed.members.length < prevCount * 0.5 || parsed.members.length > prevCount * 2)) {
      throw new Error('Found ' + parsed.members.length + ' members, but the last upload had ' + prevCount +
        '. That looks wrong, so nothing was prepared. Please check that this is the right PDF.');
    }
    const built = genBuildRows_(parsed.members, { asof: asofDate, time: asofTime, period: parsed.period, tracked: genTrackedNames_(data), cfg: genLastCfg_(data) });
    const token = Utilities.getUuid();
    CacheService.getScriptCache().put('gen_' + token, JSON.stringify({ rows: built.rows, asof: asofDate }), 1800);
    return { ok: true, token: token, account: parsed.members[0].name, period: parsed.period, memberCount: parsed.members.length,
      rows: built.rows, warnings: parsed.warnings.concat(built.warnings), startRow: genLastUsedRow_(sheet) + 1 };
  } catch (e) { return { ok: false, message: genPlainError_(e) }; }
}

// POST {token, action:'genealogyWrite', preview:<token from genealogyPreview>}
function genWrite_(b) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const raw = CacheService.getScriptCache().get('gen_' + String(b.preview || ''));
    if (!raw) throw new Error('The preview expired. Please upload the PDF and preview again.');
    const saved = JSON.parse(raw), rows = saved.rows;
    const sheet = genSheet_();
    const conflict = genFindConflict_(genReadSheet_(sheet), saved.asof);
    if (conflict) return { ok: false, code: 'duplicate', message: conflict };
    try { backup_(GEN_TAB); } catch (x) {}
    const start = genLastUsedRow_(sheet) + 1;
    const need = start + rows.length - 1 - sheet.getMaxRows();
    if (need > 0) sheet.insertRowsAfter(sheet.getMaxRows(), need);
    const range = sheet.getRange(start, 1, rows.length, 5);
    range.setNumberFormat('@');
    range.setValues(rows);
    SpreadsheetApp.flush();
    const check = sheet.getRange(start, 1, rows.length, 5).getDisplayValues();
    for (let i = 0; i < rows.length; i++) for (let j = 0; j < 5; j++) {
      if (String(check[i][j]) !== String(rows[i][j])) throw new Error('Rows were written, but row ' + (start + i) + ' did not read back the same. Please check teamdata rows ' + start + ' to ' + (start + rows.length - 1) + ' before doing anything else.');
    }
    CacheService.getScriptCache().remove('gen_' + b.preview);
    return { ok: true, count: rows.length, firstRow: start, lastRow: start + rows.length - 1 };
  } catch (e) { return { ok: false, message: genPlainError_(e) }; }
  finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ---------- Sheet helpers ---------- */

function genCellStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, GEN_TZ, 'yyyy-MM-dd');
  return String(v === null || v === undefined ? '' : v).trim();
}

function genReadSheet_(sheet) {
  var last = sheet.getLastRow();
  if (last < 1) return [];
  var vals = sheet.getRange(1, 1, last, 5).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    out.push([genCellStr_(vals[i][0]), genCellStr_(vals[i][1]), genCellStr_(vals[i][2]), genCellStr_(vals[i][3]), genCellStr_(vals[i][4])]);
  }
  return out;
}

function genLastUsedRow_(sheet) {
  var last = sheet.getLastRow();
  if (last < 1) return 0;
  var a = sheet.getRange(1, 1, last, 5).getValues();
  for (var i = a.length - 1; i >= 0; i--) {
    for (var j = 0; j < 5; j++) if (String(a[i][j]) !== '') return i + 1;
  }
  return 0;
}

function genPvAsof_(note) {
  var m = /asof:(\d{4}-\d{2}-\d{2})/.exec(note || '');
  return m ? m[1] : '';
}

function genFindConflict_(data, asof) {
  var mon = GEN_MONTHS[parseInt(asof.substr(5, 2), 10) - 1];
  var day = String(parseInt(asof.substr(8, 2), 10));
  var perPrefix = 'per ' + day + ' ' + mon + ' ';
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    if ((r[0] === 'snap' && r[1] === asof) ||
        (r[0] === 'pv' && genPvAsof_(r[4]) === asof) ||
        (r[0] === 'cfg' && r[1] === asof) ||
        (r[0] === 'tov' && r[4].indexOf(perPrefix) === 0)) {
      return 'Rows for ' + asof + ' already exist in teamdata (around row ' + (i + 1) + '). Nothing was written, to protect your history. If this is a new pull, change the as-of date or time.';
    }
  }
  return '';
}

function genPreviousSnapCount_(data) {
  var latest = '';
  for (var i = 0; i < data.length; i++) if (data[i][0] === 'snap' && data[i][1] > latest) latest = data[i][1];
  if (!latest) return 0;
  var n = 0;
  for (var k = 0; k < data.length; k++) if (data[k][0] === 'snap' && data[k][1] === latest) n++;
  return n;
}

// Names (upper case) that had a pv row on the most recent as-of date.
function genTrackedNames_(data) {
  var latest = '';
  for (var i = 0; i < data.length; i++) if (data[i][0] === 'pv') { var a = genPvAsof_(data[i][4]); if (a > latest) latest = a; }
  var set = {};
  if (!latest) return null;
  for (var k = 0; k < data.length; k++) {
    if (data[k][0] === 'pv' && genPvAsof_(data[k][4]) === latest) set[data[k][2].toUpperCase()] = true;
  }
  return set;
}

function genLastCfg_(data) {
  for (var i = data.length - 1; i >= 0; i--) {
    if (data[i][0] === 'cfg' && data[i][2] === 'lifetime') return { value: data[i][3], note: data[i][4] };
  }
  return null;
}

/* ---------- PDF to text (Advanced Drive Service) ---------- */

function genPdfToText_(base64, fileName) {
  if (typeof Drive === 'undefined' || !Drive.Files) {
    throw new Error('The Drive advanced service is not switched on. In Apps Script click Services (+), add "Drive API", then try again.');
  }
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), 'application/pdf', fileName || 'genealogy.pdf');
  var id = null;
  try {
    var file;
    if (typeof Drive.Files.create === 'function') {            // Drive API v3
      file = Drive.Files.create({ name: 'tmp-genealogy-' + Date.now(), mimeType: 'application/vnd.google-apps.document' }, blob);
    } else {                                                   // Drive API v2
      file = Drive.Files.insert({ title: 'tmp-genealogy-' + Date.now(), mimeType: 'application/pdf' }, blob, { ocr: true, ocrLanguage: 'en' });
    }
    id = file.id;
    var text = DocumentApp.openById(id).getBody().getText();
    if (!text || text.length < 20) throw new Error('Could not read any text from this PDF. Is it the Team Genealogy PDF from Nu Skin?');
    return text;
  } catch (e) {
    var msg = String(e && e.message || e);
    if (/Could not read any text/.test(msg)) throw e;
    throw new Error('Could not convert the PDF to text (' + msg + ').');
  } finally {
    if (id) {
      try { Drive.Files.remove(id); }
      catch (e1) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e2) {} }
    }
  }
}

/* ---------- Parsing (pure, no Google services) ---------- */

function genToNum_(s) {
  s = String(s).trim();
  if (s === '-' || s === '') return 0;
  return parseFloat(s.replace(/,/g, ''));
}

function genParsePdfText_(raw) {
  var warnings = [];
  var text = String(raw).replace(/[ \t\r]/g, ' ').replace(/\s+/g, ' ');

  var pm = /Commission\s+Period\s+([A-Za-z]+)\s+(\d{4})/i.exec(text);
  if (!pm) return { error: 'Could not find the "Commission Period" in this PDF. Is it the Team Genealogy PDF?' };
  var mi = GEN_MONTH_FULL.indexOf(pm[1].toLowerCase());
  if (mi < 0) return { error: 'Could not understand the commission period "' + pm[1] + ' ' + pm[2] + '".' };
  var period = pm[2] + '-' + ('0' + (mi + 1)).slice(-2);

  var num = '[\\d,]*\\.\\d{2}';
  var tail = '(\\d+)\\s+(' + num + ')\\s+(' + num + '|-)\\s+(\\d+|-)(?=\\s|$)';
  var re = new RegExp('(?<![\\d.,/])(\\d)\\s+([A-Za-z][A-Za-z.\'()\\-, ]*?)\\s+(' + GEN_TITLES.join('|') + ')\\s+' + tail, 'gi');

  var members = [];
  var m;
  while ((m = re.exec(text)) !== null) {
    var name = m[2].replace(/\s*\((?:LT|[A-Z]{1,3})\)\s*$/i, '').replace(/\s+/g, ' ').trim();
    members.push({
      lvl: parseInt(m[1], 10),
      name: name,
      title: m[3].replace(/\b([a-z])/g, function (c) { return c.toUpperCase(); }),
      bblk: parseInt(m[4], 10),
      gsv: genToNum_(m[5]),
      ltsv: genToNum_(m[6]),
      flex: genToNum_(m[7])
    });
  }

  var tripletRe = new RegExp(num + '\\s+(?:' + num + '|-)\\s+(?:\\d+|-)(?=\\s|$)', 'g');
  var expected = (text.match(tripletRe) || []).length;

  if (members.length === 0) return { error: 'No member lines were found in this PDF. Nothing was prepared.' };
  if (members.length < GEN_MIN_MEMBERS) return { error: 'Only ' + members.length + ' member line(s) were found, which is too few. Nothing was prepared.' };
  if (members.length > GEN_MAX_MEMBERS) return { error: members.length + ' members were found, which is far more than expected. Nothing was prepared.' };
  if (expected > members.length) return { error: 'Read ' + members.length + ' member lines but the PDF seems to hold about ' + expected + '. Some lines could not be read (maybe a new title name). Nothing was prepared.' };
  if (members[0].lvl !== 0) return { error: 'The first line is not the account holder (level 0). Nothing was prepared.' };
  var zero = 0;
  for (var i = 0; i < members.length; i++) if (members[i].lvl === 0) zero++;
  if (zero !== 1) return { error: 'Expected exactly one level 0 line (the account holder) but found ' + zero + '. Nothing was prepared.' };

  return { period: period, members: members, warnings: warnings };
}

/* ---------- Row building (pure) ---------- */

function genComma_(n, dec) {
  var s = (Math.round(n * 100) / 100).toFixed(dec);
  return s.replace('.', ',');
}

function genPlain_(n) {
  return String(Math.round(n * 100) / 100);
}

function genTitleCaseName_(name) {
  return name.toLowerCase().split(' ').map(function (w) {
    if (w === 'pt' || w === 'pt.') return w.toUpperCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}

function genBuildRows_(members, ctx) {
  var warnings = [];
  var asof = ctx.asof;
  var dayMon = parseInt(asof.substr(8, 2), 10) + ' ' + GEN_MONTHS[parseInt(asof.substr(5, 2), 10) - 1];
  var per = 'per ' + dayMon + ' ' + ctx.time;
  var rows = [];
  var root = members[0];

  var legs = members.filter(function (x) { return x.lvl === 1; });
  var legSum = 0;
  legs.forEach(function (l) { legSum += l.ltsv; });
  var org = Math.round((legSum + root.gsv) * 100) / 100;

  rows.push(['tov', ctx.period, 'org', genComma_(org, 2), per]);
  rows.push(['tov', ctx.period, 'personal', genComma_(root.gsv, 2), per]);
  legs.slice().sort(function (a, b) { return b.ltsv - a.ltsv; }).forEach(function (l) {
    rows.push(['tov', ctx.period, 'leg:' + genTitleCaseName_(l.name), genComma_(l.ltsv, 2), per]);
  });

  var untracked = [];
  members.forEach(function (x) {
    var tracked = ctx.tracked ? !!ctx.tracked[x.name.toUpperCase()] : (x.lvl === 0 || x.gsv > 0);
    if (tracked) {
      rows.push(['pv', ctx.period, x.name.toUpperCase(), genComma_(x.gsv, 2), 'ltsv:' + genPlain_(x.ltsv) + '|asof:' + asof]);
    } else if (x.gsv > 0) {
      untracked.push(x.name);
    }
  });
  if (!ctx.tracked) warnings.push('No earlier pv rows were found, so every member with GSV above 0 got a pv row.');
  if (untracked.length) warnings.push('Not added as pv rows (not tracked before, GSV above 0): ' + untracked.join(', ') + '. They still appear in the snap rows.');

  members.forEach(function (x) {
    var json = '{"lvl":' + x.lvl + ',"title":' + JSON.stringify(x.title) + ',"bblk":' + x.bblk +
      ',"ltsv":' + genPlain_(x.ltsv) + ',"flex":' + genPlain_(x.flex) + ',"t":"' + ctx.time + '"}';
    rows.push(['snap', asof, x.name, genComma_(x.gsv, 2), json]);
  });

  if (ctx.cfg) {
    rows.push(['cfg', asof, 'lifetime', ctx.cfg.value, ctx.cfg.note]);
  } else {
    warnings.push('No earlier "cfg lifetime" row was found, so no lifetime row was added.');
  }
  return { rows: rows, warnings: warnings };
}

function genPlainError_(e) {
  var msg = String(e && e.message ? e.message : e);
  if (/Authorization|permission|scope/i.test(msg)) {
    return msg + ' (If a permission window appeared, approve it and try again.)';
  }
  return msg;
}
