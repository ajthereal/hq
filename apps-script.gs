// HQ sync. Paste into script.google.com, set TOKEN in the keys file, deploy as Web app.
// After pasting a new version of this file you MUST re-deploy: Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
// Otherwise the web app keeps running the old code and new actions (teamupdate, teamfocus, inboxadd, stockmove) answer bad-request.
// New for the Stock tab: GET stockv2 (Products and Moves tabs) and POST stockmove. Both need this version to be redeployed.
// Stock needs one more thing: run authDrive once after pasting, so the script may open the stock Sheet and save photos to Drive.
// TOKEN (your secret code) lives in the keys file, so pasting a new version of this file never touches it.
// CRM funnel (people stage history, iPhone funnel widget) lives in crm.gs: paste it as a new file crm, run crmSetup once, redeploy.
// People clean-up (merge doubles, undo, links to Nu Skin and the Group tree) lives in people.gs: paste it as a new file people, redeploy.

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
function read_(n, spread) {
  const v = (spread ? (spread.getSheetByName(n) || spread.insertSheet(n)) : sh_(n)).getDataRange().getValues();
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
// One phone rule for the whole server: digits only, 8 digits = Singapore (65), 0.. / 620.. / 8.. = Indonesia (62).
function phone_(v) {
  const d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.length === 8) return '65' + d;
  if (d.indexOf('620') === 0) return '62' + d.slice(3);
  if (d.charAt(0) === '0') return '62' + d.slice(1);
  if (d.charAt(0) === '8') return '62' + d;
  return d;
}
// days=N: teamdata drops snap rows older than N days (period = yyyy-mm-dd), treenodes drops snapshots older than N days (snap = sYYYYMMDDHHmm). History stays in the sheet.
// When N is more than 62, rows of the last 62 days all come back, older ones only for the last snapshot date of each month
// (treenodes: the last snapshot of each tree in each month), which is what the month pickers use.
function recent_(n, rows, days) {
  if (!(days > 0) || (n !== 'teamdata' && n !== 'treenodes')) return rows;
  const cutAt = x => Utilities.formatDate(new Date(Date.now() - x * 864e5), 'Asia/Jakarta', 'yyyy-MM-dd');
  const cut = cutAt(days), full = days > 62 ? cutAt(62) : cut;
  const info = r => { // { d: yyyy-mm-dd or '', k: month group key, id: snapshot id } or null for rows that are always kept
    if (n === 'teamdata') { if (r.type !== 'snap') return null; const d = String(r.period || '').slice(0, 10); return { d: d, k: d.slice(0, 7), id: d }; }
    const sn = String(r.snap || ''), m = /^s(\d{4})(\d{2})(\d{2})/.exec(sn), d = m ? m[1] + '-' + m[2] + '-' + m[3] : '';
    return { d: d, k: String(r.tree || '') + '|' + d.slice(0, 7), id: sn };
  };
  const last = {};
  rows.forEach(r => { const x = info(r); if (x && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.d < full && (!last[x.k] || x.id > last[x.k])) last[x.k] = x.id; });
  return rows.filter(r => {
    const x = info(r);
    if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.d)) return true;
    return x.d >= full || (x.d >= cut && last[x.k] === x.id);
  });
}
// GET name=<tab>&tail=N: the header plus only the last N data rows of one tab (for append-only logs like notifs).
function tail_(n, count) {
  const s = sh_(n), last = s.getLastRow(), lc = s.getLastColumn();
  if (last < 2 || lc < 1) return [];
  const k = Math.min(count, last - 1), h = s.getRange(1, 1, 1, lc).getValues()[0];
  return s.getRange(last - k + 1, 1, k, lc).getValues().map(r => { const o = {}; h.forEach((x, i) => { if (x) o[x] = String(r[i]); }); return o; });
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e) {
  try {
    // JFam's own key (jfam.gs): opens only the tab jflog.
    if (typeof jfGet_ === 'function') { const j = jfGet_(e); if (j) return json_(j); }
    // KEEP when editing this file: Library natural voice (library-audio.gs). Without this line Library's Puck/Heart voice stops.
    if (e.parameter.name === '_libaudio' && typeof libAudioGet_ === 'function') return json_(libAudioGet_(e.parameter));
    // Funnel widget: its own key (crm.gs), or the HQ secret code. A wrong key falls through to the token check below.
    if (e.parameter.name === 'funnel' && typeof crmFunnel_ === 'function' && (crmKeyOk_(e.parameter.key) || e.parameter.token === TOKEN)) return json_(crmFunnel_());
    if (e.parameter.token !== TOKEN) return json_({ error: 'token' });
    if (e.parameter.name === '_info') return json_({ rows: [{ id: ss_().getId(), url: ss_().getUrl(), v: 2 }] });
    if (e.parameter.name === '_rec') return json_(recs_());
    if (e.parameter.name === '_waudio') return json_(waudio_());
    if (e.parameter.name === '_file') return json_(file_(e.parameter.id, Number(e.parameter.part) || 0));
    if (e.parameter.name === 'stocklog') return json_(stocklog_());
    if (e.parameter.name === 'stockv2') return json_(stockv2_());
    if (e.parameter.name === 'events') return json_({ rows: events_(e.parameter.from, e.parameter.to) });
    // The year page's tab (year.gs) is never read by name: secret dreams need their own code.
    if (/^(_bak_|_day_)?year$/i.test(String(e.parameter.name || '').trim())) return json_({ error: 'private' });
    // Reads never wait for the lock: saves overwrite in place, so a tab is never empty mid-save.
    const days = Number(e.parameter.days) || 0;
    // Batch: names=a,b,c reads plain tabs only (the special names above, starting with _ or stock*/events, answer an error inside their entry).
    if (e.parameter.names) {
      const sp = ss_(), tabs = {};
      String(e.parameter.names).split(',').forEach(n => {
        n = n.trim(); if (!n || tabs[n]) return;
        if (n.charAt(0) === '_' || n.toLowerCase() === 'year' || n === 'events' || n === 'stocklog' || n === 'stockv2') { tabs[n] = { error: 'not-batchable' }; return; }
        try { tabs[n] = { rows: recent_(n, read_(n, sp), days) }; } catch (err) { tabs[n] = { error: String(err) }; }
      });
      return json_({ ok: true, tabs: tabs });
    }
    const tail = Math.floor(Number(e.parameter.tail) || 0);
    if (tail > 0) return json_({ rows: tail_(e.parameter.name, tail) });
    return json_({ rows: recent_(e.parameter.name, read_(e.parameter.name), days) });
  } catch (err) { return json_({ error: 'server', message: String(err) }); }
}
function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: 'bad-request' }); }
  // JFam's own key (jfam.gs): may only add rows to jflog.
  if (typeof jfPost_ === 'function') { const j = jfPost_(b); if (j) return json_(j); }
  // Bao food diary (Cynthia's phone): has its own token, checked inside bao_() in food-diary.gs, so it never sees the HQ token.
  if (b.app === 'bao') { try { return json_(bao_(b)); } catch (err) { return json_({ error: 'server', message: 'Something went wrong on the sheet. It will try again.' }); } }
  // Funnel widget moves (crm.gs): the widget key or the HQ secret code.
  if ((b.action === 'move' || b.action === 'no') && typeof crmAction_ === 'function' && (crmKeyOk_(b.key) || b.token === TOKEN)) {
    try { return json_(crmAction_(b, b.token === TOKEN ? 'hq' : 'widget')); } catch (err) { return json_({ error: 'server', message: String(err) }); }
  }
  // KEEP when editing this file: Library natural voice (library-audio.gs). Without this line Library's Puck/Heart voice stops.
  if (b.app === 'libaudio' && typeof libAudioPost_ === 'function') return json_(libAudioPost_(b));
  if (b.token !== TOKEN) return json_({ error: 'token' });
  if (b.action === 'people' && typeof pplAction_ === 'function') { try { return json_(pplAction_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  if (b.action === 'vgsync' && typeof vgsync_ === 'function') { try { return json_(vgsync_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  // The year page: dreams, photos and the money page live in the file year.gs
  if (b.action === 'year' && typeof yearAction_ === 'function') { try { return json_(yearAction_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  if (/^(_bak_|_day_)?year$/i.test(String(b.name || '').trim())) return json_({ error: 'private' });
  // HQ notifications: notifyAction_() lives in the file notify.gs
  if (b.action === 'pushsub' || b.action === 'pushtest') { try { return json_(notifyAction_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  // Library "Sync books" button: libSync_() lives in the file library-sync.gs
  if (b.action === 'syncbooks') { try { return json_(libSync_()); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  if (b.action === 'jfappend') { try { return json_(jfAppend_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
  if (b.action === 'event') {
    // Add a meeting: default 2 hours on your main calendar (AJ Jonathan).
    try {
      const st = new Date(b.date + 'T' + b.time + ':00+07:00');
      CalendarApp.getDefaultCalendar().createEvent(b.title, st, new Date(st.getTime() + (b.minutes || 120) * 60000));
      return json_({ ok: true });
    } catch (err) { return json_({ error: 'server', message: String(err) }); }
  }
  // Stock moves: validated against the balances in the Moves tab, so it takes its own lock.
  if (b.action === 'stockmove') {
    try {
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try {
        // rid = repeat protection: a move sent twice (lost reply, retry) is done once, the second call gets the first answer.
        const pr = PropertiesService.getScriptProperties();
        let seen = []; try { seen = JSON.parse(pr.getProperty('STK_RIDS') || '[]'); } catch (x) { seen = []; }
        const rid = typeof b.rid === 'string' && b.rid ? b.rid : '';
        const hit = rid && seen.filter(x => x[0] === rid)[0];
        if (hit) return json_(hit[1]);
        const res = stockmove_(b);
        if (rid && res && res.ok) {
          seen.push([rid, res]); seen = seen.slice(-50);
          while (seen.length > 1 && JSON.stringify(seen).length > 8500) seen.shift(); // a Script Property holds 9 KB
          pr.setProperty('STK_RIDS', JSON.stringify(seen));
        }
        return json_(res);
      } finally { lock.releaseLock(); }
    } catch (err) { return json_({ error: 'server', message: String(err) }); }
  }
  if (b.action === 'teamupdate' || b.action === 'teamfocus' || b.action === 'inboxadd') {
    try {
      ss_(); // make sure the sheet exists before taking the lock
      const lock = LockService.getScriptLock(); lock.waitLock(30000);
      try {
        if (b.action === 'teamupdate') return json_(teamupdate_(b));
        if (b.action === 'teamfocus') return json_(teamfocus_(b));
        return json_(inboxadd_(b));
      } finally { lock.releaseLock(); }
    } catch (err) { return json_({ error: 'server', message: String(err) }); }
  }
  if (typeof b.name !== 'string' || !b.name || !Array.isArray(b.rows)) return json_({ error: 'bad-request' });
  try {
    ss_(); // make sure the sheet exists before taking the lock
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      // Never let an empty write wipe a tab that still has data (a safety copy is kept either way).
      const cur = ss_().getSheetByName(b.name);
      const had = cur ? Math.max(cur.getLastRow() - 1, 0) : 0;
      if (typeof b.base === 'number' && had !== b.base) return json_({ error: 'stale' }); // the tab changed since the app read it
      if (!b.rows.length && had >= 2 && !b.force) return json_({ error: 'empty-refused', had: had });
      // Bao appends weigh-ins ("via Bao") straight into healthlog. If HQ saves from an older copy of the tab,
      // keep those rows instead of overwriting them.
      if (b.name === 'healthlog') {
        const have = {}; b.rows.forEach(r => { have[r.id] = 1; });
        const keep = read_('healthlog').filter(r => r.note === 'via Bao' && !have[r.id]);
        if (keep.length) b.rows = b.rows.concat(keep);
      }
      // CRM (crm.gs): stage changes go to the stagelog tab, new people get their added date.
      let crmLines = [];
      if (b.name === 'people' && typeof crmPeopleDiff_ === 'function') { try { crmLines = crmPeopleDiff_(read_('people'), b.rows, crmToday_()); } catch (err) { console.error('crm diff: ' + err); } }
      write_(b.name, b.rows);
      if (crmLines.length) { try { crmAppend_(crmLines); } catch (err) { console.error('crm stagelog: ' + err); } }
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
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'syncHabits') ScriptApp.deleteTrigger(t); });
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
function authDrive() { DriveApp.getFolderById(EBOOKS_FOLDER).getName(); DriveApp.getFolderById(RECORDINGS_FOLDER).getName(); DriveApp.getFolderById(WORSHIP_FOLDER).getName(); DriveApp.getFolderById(STOCK_FOLDER).getName(); SpreadsheetApp.openById(STOCK_SHEET).getName(); }

// ---- Appending actions. These never rewrite a tab: they append rows or touch single rows. ----
const TZ_ = 'Asia/Jakarta';
function day_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ_, 'yyyy-MM-dd') : String(v == null ? '' : v).trim(); }
function now_(p) { return Utilities.formatDate(new Date(), TZ_, p); }
function cols_(vals, names) { // header row -> column indexes (0-based), -1 if missing
  const h = vals[0].map(x => String(x).trim()); const o = {};
  names.forEach(n => { o[n] = h.indexOf(n); }); return o;
}
// Genealogy PDF, parsed in HQ. people = [{lvl,name,title,bblk,gsv,ltsv,flex}] in PDF order.
// teamdata: tov and pv rows of the period are updated in place (else appended), snap rows are appended; a same-day re-upload with b.replace first removes that day's snap rows.
// treenodes: a new Team snapshot is appended (older snapshots stay). One snapshot per day: with b.replace, that day's Team snapshot
// is removed first (the V&G pull saves every 2 hours), and people keep the ids they had in it.
// When that day is already in teamdata but treenodes has no Team snapshot for it (a save that stopped halfway), the answer is
// { error: 'exists', treeMissing: true, asof } and nothing is written. Sending the same request again with treeOnly: true writes only the tree.
function teamupdate_(b) {
  const P = b.people, period = String(b.period || ''), asof = String(b.asof || '');
  if (!/^\d{4}-\d{2}$/.test(period) || !/^\d{4}-\d{2}-\d{2}$/.test(asof) || !Array.isArray(P) || !P.length) return { error: 'bad-request' };
  // LT (the leg has Leadership Team volume) is a flag: the PDF prints it as " (LT)" after the name, the nightly pull sends lt: true.
  // Names are saved plain in teamdata, so a leg keeps one name whichever source sent it.
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (!p || typeof p.name !== 'string') continue;
    p._lt = p.lt === true || /\s*\(LT\)\s*$/i.test(p.name);
    p.name = p.name.replace(/\s*\(LT\)\s*$/i, '').trim();
  }
  const seen = {}, stack = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    if (!p || typeof p.name !== 'string' || !p.name || typeof p.lvl !== 'number' || typeof p.gsv !== 'number') return { error: 'bad-request' };
    if (seen[p.name]) return { error: 'check', message: 'The name ' + p.name + ' appears twice' };
    seen[p.name] = 1;
    if ((i === 0) !== (p.lvl === 0)) return { error: 'check', message: 'Only the first row can be level 0' };
    if (i > 0 && (p.lvl > P[i - 1].lvl + 1 || typeof p.ltsv !== 'number')) return { error: 'check', message: 'Levels or LTSV are not valid at ' + p.name };
    stack.length = p.lvl; p._p = p.lvl > 0 ? stack[p.lvl - 1] : -1; stack[p.lvl] = i;
  }
  const kids = P.map(() => 0);
  P.forEach(p => { if (p._p >= 0) kids[p._p] += p.ltsv; });
  for (let i = 1; i < P.length; i++) if (Math.abs(P[i].gsv + kids[i] - P[i].ltsv) > 0.01) return { error: 'check', message: 'LTSV does not add up for ' + P[i].name };
  const fmt = n => n.toFixed(2).replace('.', ',');
  const root = P[0], legs = P.filter(p => p.lvl === 1);
  const org = root.gsv + legs.reduce((a, l) => a + l.ltsv, 0);
  const want = [{ type: 'tov', scope: 'org', value: fmt(org), note: 'per ' + asof }, { type: 'tov', scope: 'personal', value: fmt(root.gsv), note: '' }]
    .concat(legs.map(l => ({ type: 'tov', scope: 'leg:' + l.name, value: fmt(l.ltsv), note: l._lt ? 'LT' : '' })))
    .concat(P.map(p => ({ type: 'pv', scope: p.name, value: fmt(p.gsv), note: 'ltsv:' + (p.lvl === 0 ? p.gsv : p.ltsv) + '|asof:' + asof + (p._lt ? '|lt:1' : '') })));

  // teamdata
  const t = sh_('teamdata');
  let vals = t.getLastRow() ? t.getDataRange().getValues() : [];
  if (!vals.length || !String(vals[0][0]).trim()) { t.getRange(1, 1, 1, 5).setNumberFormat('@').setValues([['type', 'period', 'scope', 'value', 'note']]); vals = [['type', 'period', 'scope', 'value', 'note']]; }
  const c = cols_(vals, ['type', 'period', 'scope', 'value', 'note']);
  if (Object.keys(c).some(k => c[k] < 0)) return { error: 'server', message: 'teamdata needs the columns type, period, scope, value, note' };
  const old = [];
  for (let r = 1; r < vals.length; r++) if (String(vals[r][c.type]) === 'snap' && day_(vals[r][c.period]) === asof) old.push(r + 1);
  const tr = teamtreeRead_(), treeHas = teamtreeHas_(tr, asof);
  if (b.treeOnly) {
    if (!old.length) return { error: 'not-found', message: 'This day is not in teamdata yet, so save the whole PDF instead' };
    if (treeHas) return { error: 'exists' };
    const nt = teamtreeWrite_(tr, P, asof, fmt);
    return { ok: true, treeOnly: true, people: P.length, nodes: nt, org: fmt(org) };
  }
  if (old.length && !b.replace) return treeHas ? { error: 'exists' } : { error: 'exists', treeMissing: true, asof: asof };
  backup_('teamdata');
  // same-day re-upload with new numbers: drop that day's snap rows, one deleteRows call per block of rows next to each other (bottom up), then reread
  if (old.length) {
    for (let i = old.length - 1; i >= 0;) { let j = i; while (j > 0 && old[j - 1] === old[j] - 1) j--; t.deleteRows(old[j], i - j + 1); i = j - 1; }
    vals = t.getDataRange().getValues();
  }
  const at = {};
  for (let r = 1; r < vals.length; r++) { const ty = String(vals[r][c.type]); if (ty === 'tov' || ty === 'pv') at[ty + '|' + day_(vals[r][c.period]).slice(0, 7) + '|' + vals[r][c.scope]] = r + 1; }
  const add = [], n = { tov: [0, 0], pv: [0, 0] }, upd = [];
  const mk = (ty, per, sc, v, nt) => { const row = new Array(vals[0].length).fill(''); row[c.type] = ty; row[c.period] = per; row[c.scope] = sc; row[c.value] = v; row[c.note] = nt; return row; };
  want.forEach(w => {
    const k = w.type + '|' + period + '|' + w.scope;
    if (at[k]) { upd.push([at[k], w.value, w.note]); n[w.type][0]++; }
    else { add.push(mk(w.type, period, w.scope, w.value, w.note)); n[w.type][1]++; }
  });
  // rows that already exist: one write per column over the rows touched, instead of two calls per row
  if (upd.length) {
    const lo = Math.min.apply(null, upd.map(u => u[0])), hi = Math.max.apply(null, upd.map(u => u[0]));
    [[c.value, 1], [c.note, 2]].forEach(x => {
      const col = vals.slice(lo - 1, hi).map(r => [r[x[0]]]);
      upd.forEach(u => { col[u[0] - lo][0] = u[x[1]]; });
      const g0 = t.getRange(lo, x[0] + 1, col.length, 1); g0.setNumberFormat('@'); g0.setValues(col);
    });
  }
  P.forEach(p => {
    const j = { lvl: p.lvl, title: p.title, ltsv: p.lvl === 0 ? null : p.ltsv, bblk: p.bblk, flex: p.flex == null ? null : p.flex };
    if (p._lt) j.lt = true;
    add.push(mk('snap', asof, p.name, fmt(p.gsv), JSON.stringify(j)));
  });
  const g = t.getRange(t.getLastRow() + 1, 1, add.length, vals[0].length);
  g.setNumberFormat('@'); g.setValues(add);

  // treenodes: new Team snapshot. Same-day re-save: ids are read from today's snapshot before it is removed, so they never change.
  let tw = tr, ids = null;
  if (b.replace && treeHas) {
    ids = teamtreePrev_(tr);
    backup_('treenodes');
    tw = teamtreeDropDay_(tr, asof);
    ids = Object.assign(teamtreePrev_(tw), ids); // someone missing from today's snapshot keeps the id of the day before
  }
  const nodes = teamtreeWrite_(tw, P, asof, fmt, ids);
  return { ok: true, people: P.length, tov: n.tov, pv: n.pv, snap: P.length, nodes: nodes, org: fmt(org) };
}
const TREE_HEAD = ['snap', 'id', 'name', 'parent', 'tree', 'status', 'hq', 'past', 'last', 'psv', 'gsv', 'bblk', 'ltsv', 'flex'];
function teamtreeRead_() {
  const tn = sh_('treenodes');
  let tv = tn.getLastRow() ? tn.getDataRange().getValues() : [];
  if (!tv.length || !String(tv[0][0]).trim()) { tn.getRange(1, 1, 1, TREE_HEAD.length).setNumberFormat('@').setValues([TREE_HEAD]); tv = [TREE_HEAD]; }
  return { tn: tn, tv: tv, tc: cols_(tv, TREE_HEAD) };
}
// true when treenodes already has a Team snapshot for that day (snap ids are s + yyyymmddhhmm)
function teamtreeHas_(tr, asof) {
  const pre = 's' + asof.replace(/-/g, '');
  for (let r = 1; r < tr.tv.length; r++) if (String(tr.tv[r][tr.tc.tree]) === 'team' && String(tr.tv[r][tr.tc.snap]).indexOf(pre) === 0) return true;
  return false;
}
// plain name -> { id, hq } from the last Team snapshot in treenodes
function teamtreePrev_(tr) {
  const tv = tr.tv, tc = tr.tc, prev = {};
  let lastSnap = '';
  for (let r = 1; r < tv.length; r++) if (String(tv[r][tc.tree]) === 'team') lastSnap = String(tv[r][tc.snap]);
  const plain = n => String(n).replace(/\s*\(LT\)\s*$/i, '').trim();
  for (let r = 1; r < tv.length; r++) if (String(tv[r][tc.tree]) === 'team' && String(tv[r][tc.snap]) === lastSnap) prev[plain(tv[r][tc.name])] = { id: String(tv[r][tc.id]), hq: String(tv[r][tc.hq]) };
  return prev;
}
// Removes that day's Team snapshot rows (bottom up, one deleteRows per block of neighbours), then rereads treenodes.
function teamtreeDropDay_(tr, asof) {
  const pre = 's' + asof.replace(/-/g, ''), old = [];
  for (let r = 1; r < tr.tv.length; r++) if (String(tr.tv[r][tr.tc.tree]) === 'team' && String(tr.tv[r][tr.tc.snap]).indexOf(pre) === 0) old.push(r + 1);
  for (let i = old.length - 1; i >= 0;) { let j = i; while (j > 0 && old[j - 1] === old[j] - 1) j--; tr.tn.deleteRows(old[j], i - j + 1); i = j - 1; }
  return teamtreeRead_();
}
// Appends one Team snapshot in a single setValues. People keep their id from the last snapshot (or from prev, when given). Returns the number of rows.
// The name keeps " (LT)" here when p._lt, because the Genealogy tab reads its LT badge from it.
function teamtreeWrite_(tr, P, asof, fmt, prevIds) {
  const tn = tr.tn, tv = tr.tv, tc = tr.tc, ncol = tv[0].length, prev = prevIds || teamtreePrev_(tr);
  const snap = 's' + asof.replace(/-/g, '') + now_('HHmm');
  const ids = P.map(p => prev[p.name] && prev[p.name].id ? prev[p.name].id : 'g' + Utilities.getUuid().replace(/-/g, '').slice(0, 10));
  const nodes = P.map((p, i) => {
    const row = new Array(ncol).fill(''), set = (k, v) => { if (tc[k] >= 0) row[tc[k]] = v; };
    set('snap', snap); set('id', ids[i]); set('name', p._lt ? p.name + ' (LT)' : p.name); set('parent', p._p >= 0 ? ids[p._p] : ''); set('tree', 'team');
    set('status', p.title); set('hq', prev[p.name] ? prev[p.name].hq : ''); set('past', '0'); set('gsv', fmt(p.gsv)); set('bblk', String(p.bblk));
    set('ltsv', p.lvl === 0 ? '' : fmt(p.ltsv)); set('flex', p.flex == null ? '' : String(p.flex));
    return row;
  });
  const g2 = tn.getRange(tn.getLastRow() + 1, 1, nodes.length, ncol);
  g2.setNumberFormat('@'); g2.setValues(nodes);
  return nodes.length;
}
// Monitoring focus: who AJ watches this month. One teamdata row: type focus, period yyyy-mm, scope yyyy-mm, note = JSON array of names.
// The row for the month is updated in place (else appended). Nothing else in the tab is touched.
function teamfocus_(b) {
  const period = String(b.period || ''), names = b.names;
  if (!/^\d{4}-\d{2}$/.test(period) || !Array.isArray(names) || names.length > 60) return { error: 'bad-request' };
  const clean = [];
  for (let i = 0; i < names.length; i++) {
    if (typeof names[i] !== 'string') return { error: 'bad-request' };
    const n = names[i].trim();
    if (n && n.length <= 80 && clean.indexOf(n) < 0) clean.push(n);
  }
  const t = sh_('teamdata');
  let vals = t.getLastRow() ? t.getDataRange().getValues() : [];
  if (!vals.length || !String(vals[0][0]).trim()) { t.getRange(1, 1, 1, 5).setNumberFormat('@').setValues([['type', 'period', 'scope', 'value', 'note']]); vals = [['type', 'period', 'scope', 'value', 'note']]; }
  const c = cols_(vals, ['type', 'period', 'scope', 'value', 'note']);
  if (Object.keys(c).some(k => c[k] < 0)) return { error: 'server', message: 'teamdata needs the columns type, period, scope, value, note' };
  const note = JSON.stringify(clean);
  for (let r = 1; r < vals.length; r++) {
    if (String(vals[r][c.type]) === 'focus' && day_(vals[r][c.period]).slice(0, 7) === period) {
      t.getRange(r + 1, c.note + 1).setNumberFormat('@').setValue(note);
      return { ok: true, names: clean.length, updated: true };
    }
  }
  const row = new Array(vals[0].length).fill('');
  row[c.type] = 'focus'; row[c.period] = period; row[c.scope] = period; row[c.value] = ''; row[c.note] = note;
  const g = t.getRange(t.getLastRow() + 1, 1, 1, vals[0].length);
  g.setNumberFormat('@'); g.setValues([row]);
  return { ok: true, names: clean.length, updated: false };
}
// Brain note: appends one row (ts, text, status new) to the inbox tab. Text is kept as typed.
function inboxadd_(b) {
  const text = typeof b.text === 'string' ? b.text.replace(/\s+$/, '') : '';
  if (!text.trim() || text.length > 20000) return { error: 'bad-request' };
  const s = sh_('inbox');
  if (!s.getLastRow()) s.getRange(1, 1, 1, 3).setNumberFormat('@').setValues([['ts', 'text', 'status']]);
  const g = s.getRange(s.getLastRow() + 1, 1, 1, 3);
  g.setNumberFormat('@'); g.setValues([[now_('yyyy-MM-dd HH:mm:ss'), text, 'new']]);
  return { ok: true };
}

// ---- Stock: the Nu Skin stock in/out log lives in its own Sheet, tab "Log". It is append-only. ----
const STOCK_SHEET = '18ZL4A9UFj0FwvnR4uPqemzCuYcSGx1aDzIc6RnnpM_Y';
const STOCK_FOLDER = '1j3IlplvrCgFPTG1cpXXGKVpvcNWaPvAI';
function stocktab_() {
  const t = SpreadsheetApp.openById(STOCK_SHEET).getSheetByName('Log');
  if (!t) throw new Error('The stock Sheet has no tab called Log');
  return t;
}
function stockcell_(v, k) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ_, k === 'Logged at' ? 'yyyy-MM-dd HH:mm' : k === 'Expiry' ? 'yyyy-MM' : 'yyyy-MM-dd');
  return String(v == null ? '' : v);
}
// GET name=stocklog: every row of the Log tab as an object keyed by the header names.
function stocklog_() {
  const v = stocktab_().getDataRange().getValues();
  if (v.length < 2) return { rows: [] };
  const h = v[0].map(x => String(x).trim());
  return { rows: v.slice(1).filter(r => r.some(x => String(x).trim() !== '')).map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = stockcell_(r[i], k); }); return o; }) };
}

// ---- Stock v2: where every item is. Tabs "Products" and "Moves" in the same stock Sheet. Moves is append-only, balances are always added up from it. ----
const PRODUCTS_HEAD = ['Name', 'Group', 'Kind', 'Contents', 'Swap', 'Active'];
const MOVES_HEAD = ['Logged at', 'Date', 'Batch', 'Action', 'Product', 'Qty', 'Expiry', 'From', 'To', 'Person', 'Place', 'Ref', 'Photo link', 'Notes'];
const STOCK_KINDS = ['order', 'arrived', 'give', 'lend', 'return', 'change', 'count', 'product'];
const STOCK_KEEP = ['rack', 'owed', 'lent', 'onway'];
const STOCK_PLACES = STOCK_KEEP.concat(['nuskin', 'out', 'count', 'return']);
function stocktab2_(name) {
  const t = SpreadsheetApp.openById(STOCK_SHEET).getSheetByName(name);
  if (!t) throw new Error('The stock Sheet has no tab called ' + name);
  return t;
}
function stockrows_(t) {
  const v = t.getDataRange().getValues();
  if (v.length < 2) return [];
  const h = v[0].map(x => String(x).trim());
  return v.slice(1).filter(r => r.some(x => String(x).trim() !== '')).map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = stockcell_(r[i], k); }); return o; });
}
// GET name=stockv2: { products, moves }, rows as objects keyed by the header names.
function stockv2_() {
  try { return { products: stockrows_(stocktab2_('Products')), moves: stockrows_(stocktab2_('Moves')) }; }
  catch (err) { return { error: 'server', message: String(err && err.message ? err.message : err) }; }
}
function stockkey_(pl, product, person, expiry) {
  return pl === 'rack' ? 'rack|' + product.toLowerCase() + '|' + expiry : pl + '|' + person.toLowerCase() + '|' + product.toLowerCase();
}
// POST stockmove: {kind, date, person, place, ref, notes, lines:[{product, qty, expiry, from, to, person?}], photo?:{name,mime,base64}}
// kind 'product' adds a product instead: {kind:'product', group, lines:[{product:name}]}.
function stockmove_(b) {
  const bad = m => ({ error: 'bad-request', message: m });
  const txt = (x, n) => String(x == null ? '' : x).trim().slice(0, n || 500);
  const kind = txt(b.kind, 20).toLowerCase(), date = txt(b.date, 10);
  if (STOCK_KINDS.indexOf(kind) < 0) return bad('Unknown stock action ' + kind);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad('The date is not valid');
  const lines = Array.isArray(b.lines) ? b.lines : [];
  if (lines.length < 1 || lines.length > 60) return bad('A move needs 1 to 60 lines');
  let pt, mt;
  try { pt = stocktab2_('Products'); mt = stocktab2_('Moves'); } catch (err) { return { error: 'server', message: String(err.message || err) }; }
  const pv = pt.getDataRange().getValues(), pc = cols_(pv, PRODUCTS_HEAD);
  if (Object.keys(pc).some(k => pc[k] < 0)) return { error: 'server', message: 'The Products tab needs the columns ' + PRODUCTS_HEAD.join(', ') };
  const known = {};
  for (let r = 1; r < pv.length; r++) {
    const n = String(pv[r][pc['Name']]).trim();
    if (n) known[n.toLowerCase()] = { name: n, active: String(pv[r][pc['Active']]).trim().toLowerCase() !== 'no' };
  }
  if (kind === 'product') {
    const name = txt(lines[0] && lines[0].product || b.name, 120);
    if (!name) return bad('Write the product name');
    const group = ['TRME', 'Supplements', 'Skin', 'Other'].indexOf(txt(b.group, 20)) > -1 ? txt(b.group, 20) : 'Other';
    if (known[name.toLowerCase()]) return { ok: true, batch: '', rows: [], existing: true };
    const row = new Array(pv[0].length).fill('');
    row[pc['Name']] = name; row[pc['Group']] = group; row[pc['Kind']] = 'item'; row[pc['Active']] = 'yes';
    const g = pt.getRange(pt.getLastRow() + 1, 1, 1, pv[0].length);
    g.setNumberFormat('@'); g.setValues([row]);
    return { ok: true, batch: '', rows: [], product: { Name: name, Group: group, Kind: 'item', Contents: '', Swap: '', Active: 'yes' } };
  }
  const mv = mt.getDataRange().getValues(), mc = cols_(mv, MOVES_HEAD);
  if (Object.keys(mc).some(k => mc[k] < 0)) return { error: 'server', message: 'The Moves tab needs the columns ' + MOVES_HEAD.join(', ') };
  // Current balances and the next batch number, from the rows already in Moves
  const bal = {}; let maxB = 0;
  const bump = (pl, product, person, expiry, d) => { if (STOCK_KEEP.indexOf(pl) < 0) return; const k = stockkey_(pl, product, person, expiry); bal[k] = (bal[k] || 0) + d; };
  for (let r = 1; r < mv.length; r++) {
    const x = k => stockcell_(mv[r][mc[k]], k).trim();
    const m = /^B-(\d+)$/.exec(x('Batch')); if (m) maxB = Math.max(maxB, Number(m[1]));
    const q = parseInt(x('Qty'), 10) || 0, pr = x('Product'), pe = x('Person'), ex = x('Expiry').slice(0, 7);
    bump(x('From').toLowerCase(), pr, pe, ex, -q); bump(x('To').toLowerCase(), pr, pe, ex, q);
  }
  const batch = 'B-' + ('000' + (maxB + 1)).slice(-4), when = now_('yyyy-MM-dd HH:mm');
  let link = '';
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i] || {};
    const p = known[txt(l.product, 120).toLowerCase()];
    if (!p || !p.active) return bad((txt(l.product, 120) || 'A product') + ' is not in the Products list');
    const qs = String(l.qty == null ? '' : l.qty).trim(), qty = /^\d{1,3}$/.test(qs) ? Number(qs) : 0;
    if (qty < 1 || qty > 999) return bad('Quantity for ' + p.name + ' must be a whole number from 1 to 999');
    const expiry = txt(l.expiry, 7);
    if (expiry && !/^\d{4}-(0[1-9]|1[0-2])$/.test(expiry)) return bad('The expiry of ' + p.name + ' must be a month like 2027-05');
    const from = txt(l.from, 10).toLowerCase(), to = txt(l.to, 10).toLowerCase();
    if (STOCK_PLACES.indexOf(from) < 0 || STOCK_PLACES.indexOf(to) < 0) return bad('Unknown place on the line for ' + p.name);
    if (from === 'out' || to === 'nuskin' || to === 'return') return bad('That move is not allowed for ' + p.name + ': ' + from + ' to ' + to);
    if (STOCK_KEEP.indexOf(from) < 0 && STOCK_KEEP.indexOf(to) < 0) return bad('The line for ' + p.name + ' does not move anything in or out of a place');
    const person = txt(l.person != null ? l.person : b.person, 200);
    const needs = from === 'owed' || from === 'lent' || to === 'owed' || to === 'lent' || (to === 'out' && (kind === 'give' || kind === 'lend'));
    if (needs && !person) return bad('Write the person\'s name for ' + p.name);
    if (STOCK_KEEP.indexOf(from) > -1) {
      const k = stockkey_(from, p.name, person, expiry), have = bal[k] || 0;
      if (have < qty) return bad('Only ' + Math.max(have, 0) + ' ' + p.name + ' left in ' + from);
    }
    bump(from, p.name, person, expiry, -qty); bump(to, p.name, person, expiry, qty);
    out.push({ product: p.name, qty: qty, expiry: expiry, from: from, to: to, person: person });
  }
  if (b.photo && b.photo.base64) {
    const safe = s => String(s).replace(/[\\/:*?"<>|]+/g, '-').trim();
    const name = safe(b.photo.name || (date + ' ' + kind + ' ' + batch + '.jpg')).slice(0, 120);
    const blob = Utilities.newBlob(Utilities.base64Decode(String(b.photo.base64)), String(b.photo.mime || 'image/jpeg'), name);
    link = DriveApp.getFolderById(STOCK_FOLDER).createFile(blob).getUrl();
  }
  const ncol = mv[0].length, rows = [], objs = [];
  out.forEach(l => {
    const o = { 'Logged at': when, 'Date': date, 'Batch': batch, 'Action': kind, 'Product': l.product, 'Qty': String(l.qty), 'Expiry': l.expiry, 'From': l.from, 'To': l.to, 'Person': l.person,
      'Place': txt(b.place, 200), 'Ref': txt(b.ref, 100), 'Photo link': link, 'Notes': txt(b.notes, 1000) };
    const row = new Array(ncol).fill(''); MOVES_HEAD.forEach(k => { row[mc[k]] = o[k]; });
    rows.push(row); objs.push(o);
  });
  const g = mt.getRange(mt.getLastRow() + 1, 1, rows.length, ncol);
  g.setNumberFormat('@'); g.setValues(rows);
  return { ok: true, batch: batch, rows: objs };
}
