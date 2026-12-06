// HQ Telegram extras: a meeting brief 15 minutes before each calendar event, and a text-to-task inbox.
// 1. In your Apps Script project add a new file and name it telegram-plus (it sits next to apps-script, telegram and automations).
// 2. Paste this whole file in and save. It needs no token or Sheet ID, it reuses the ones from the other files.
// 3. Choose tgPlusSetup in the function menu and press Run once. You get a confirmation message in Telegram.
// After that: every event on your main calendar gets a short brief about 15 minutes before it starts
// (also as an HQ notification when notify.gs is in the project),
// and any text you send to your bot becomes a task (try: call Rina tomorrow 3pm).

const TGP_JOBS = ['tgBriefCheck', 'tgInbox'];
const TGP_WINDOW_MIN = 8, TGP_WINDOW_MAX = 15; // an event is briefed once, when it first falls inside this many minutes from now

function tgPlusSetup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('TG_CHAT')) throw new Error('Run telegramSetup first, so the bot knows your chat. Then run tgPlusSetup again.');
  ScriptApp.getProjectTriggers().forEach(t => { if (TGP_JOBS.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tgBriefCheck').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('tgInbox').timeBased().everyMinutes(1).create();
  // Skip anything already waiting in the bot, so old messages do not turn into tasks.
  try {
    const up = tgApi_('getUpdates', { timeout: 0 }).result || [];
    if (up.length) p.setProperty('TG_OFFSET', String(up[up.length - 1].update_id + 1));
  } catch (e) { tgLog_('inbox', 'failed', 'setup: ' + (e.message || e)); }
  if (typeof hqChat === 'function') hqChat('meetings', 'Meeting briefs are on', 'I send a brief about 15 minutes before each calendar event.', '?go=chat:meetings', false);
  else tgSend_('setup', 'Meeting briefs and the task inbox are on.\nI send a brief about 15 minutes before each calendar event. Send me any text and it becomes a task, like: call Rina tomorrow 3pm');
}

// ---------- meeting brief ----------
function tgBriefCheck() {
  const now = new Date(), p = PropertiesService.getScriptProperties();
  const td = tgDn_(Utilities.formatDate(now, TG_TZ, 'yyyy-MM-dd'));
  const lo = now.getTime() + TGP_WINDOW_MIN * 60000, hi = now.getTime() + TGP_WINDOW_MAX * 60000;
  tgpPrune_(p, now.getTime());
  let events = [];
  try {
    events = CalendarApp.getDefaultCalendar().getEvents(now, new Date(hi + 60000))
      .filter(e => !e.isAllDayEvent() && e.getStartTime().getTime() > lo && e.getStartTime().getTime() <= hi);
  } catch (e) { tgLog_('brief', 'failed', 'calendar: ' + (e.message || e)); return; }
  if (!events.length) return;
  let people = [], buys = [];
  try { people = read_('people'); } catch (e) { tgLog_('brief', 'failed', 'people tab: ' + (e.message || e)); }
  try { buys = read_('purchases'); } catch (e) { /* purchases are optional */ }
  events.forEach(ev => {
    const key = 'TGB_' + ev.getId() + '_' + ev.getStartTime().getTime();
    const pkey = 'TGB_P' + ev.getId() + '_' + ev.getStartTime().getTime(); // the HQ push copy, retried on its own
    if (p.getProperty(key) && p.getProperty(pkey)) return;
    const mins = Math.max(1, Math.round((ev.getStartTime().getTime() - now.getTime()) / 60000));
    let m;
    try { m = tgpBrief_(ev, mins, td, now, people, buys); } catch (e) { tgLog_('brief', 'failed', String(e.message || e)); return; }
    if (typeof hqChat === 'function') {
      // HQ Chat replaces the Telegram copy. One live push, and the key stops it from repeating every 5 minutes.
      if (!p.getProperty(pkey)) {
        const ok = hqChat('meetings', m.push.title, m.push.body, m.push.url, true);
        if (ok !== false) { p.setProperty(pkey, '1'); p.setProperty(key, '1'); }
      }
      return;
    }
    // Old path until chat.gs is pasted: Telegram brief plus the HQ push.
    if (!p.getProperty(key)) {
      try { tgSendMarkup_('brief', m.text, m.markup); p.setProperty(key, '1'); } catch (e) { tgLog_('brief', 'failed', String(e.message || e)); }
    }
    if (!p.getProperty(pkey) && typeof hqNotify === 'function') {
      const r = hqNotify(m.push.title, m.push.body, m.push.url, 'brief-' + ev.getStartTime().getTime(), { urgent: true });
      if (!r.error) p.setProperty(pkey, '1');
    }
  });
}
function tgpPrune_(p, nowMs) {
  const all = p.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf('TGB_') !== 0) return;
    const start = Number(k.slice(k.lastIndexOf('_') + 1));
    if (!start || start < nowMs - 86400000) p.deleteProperty(k);
  });
}
function tgpBrief_(ev, mins, td, now, people, buys) {
  const title = ev.getTitle() || 'Event', loc = ev.getLocation() || '', desc = ev.getDescription() || '';
  const hm = Utilities.formatDate(ev.getStartTime(), TG_TZ, 'HH.mm');
  const lines = ['<b>In ' + mins + ' min · ' + hm + ' ' + tgEsc_(title) + '</b>'];
  const link = (loc + ' ' + desc);
  if (/zoom\.us|zoom\.com/i.test(link)) lines.push('Zoom link in the calendar');
  else if (/meet\.google\.com/i.test(link)) lines.push('Meet link in the calendar');
  else if (loc) lines.push(tgEsc_(loc));
  const p = tgpMatch_(title, people);
  const kb = [[{ text: 'Open HQ', url: TG_URL }]];
  if (p) {
    const name = String(p.name).trim(), st = p.stage || 'No stage';
    lines.push('');
    lines.push('<b>' + tgEsc_(name) + '</b> · ' + tgEsc_(st));
    const lc = tgDn_(p.lastContact);
    lines.push('Last talk ' + (lc == null ? 'never' : (td - lc <= 0 ? 'today' : (td - lc) + (td - lc === 1 ? ' day ago' : ' days ago'))));
    if (p.nextAction) lines.push('Next step: ' + tgEsc_(p.nextAction));
    if (p.notes) lines.push('Note: ' + tgEsc_(String(p.notes).replace(/\s+/g, ' ').trim().slice(0, 200)));
    const pidv = p.id || p.name;
    let last = null;
    buys.forEach(x => { if (x.pid === pidv && x.product && (!last || String(x.date) > String(last.date))) last = x; });
    lines.push(last ? 'Bought: ' + tgEsc_(last.product) + (last.date ? ' on ' + tgEsc_(last.date) : '') : 'Bought: nothing yet');
    const t0 = tgDn_(p.trmeStart);
    if (t0 != null && st === 'TRME Active') lines.push('ageLOC® TRME® day ' + (td - t0));
    const bd = tgpBdIn_(p.birthday, td);
    if (bd != null && bd <= 7) lines.push('Birthday ' + (bd === 0 ? 'today' : bd === 1 ? 'tomorrow' : 'in ' + bd + ' days'));
    lines.push('Goal for this call: ' + tgEsc_(p.nextAction ? p.nextAction : tgpGoal_(st)));
    const wa = tgpWa_(p.phone);
    if (wa) kb.push([{ text: 'WhatsApp ' + name.split(/\s+/)[0], url: 'https://wa.me/' + wa }]);
  }
  const pl = ['In ' + mins + ' min · ' + hm + ' ' + title];
  const pb = p ? [String(p.name).trim() + ' · ' + (p.stage || 'No stage'), p.nextAction ? 'Next step: ' + String(p.nextAction).replace(/\s+/g, ' ').trim() : 'Goal: ' + tgpGoal_(p.stage || '')].join('\n') : (loc ? loc : 'Starts at ' + hm);
  const push = { title: pl[0], body: pb, url: p && p.id ? '?go=person:' + encodeURIComponent(p.id) : '?go=today' };
  return { text: lines.join('\n'), markup: { inline_keyboard: kb }, push: push };
}
function tgpGoal_(st) {
  return ({
    'Prospect': 'book a Prysm scan or close ageLOC® TRME®',
    'Closing': 'close and set a start date',
    'TRME Active': 'check results and next step',
    'Customer': 'reorder or next product',
    'Warming Partner': 'ABC and Leverage meeting',
    'Partner': 'plan the next 30 days'
  })[st] || 'get to know them';
}
function tgpWa_(phone) { return phone_(phone); } // phone_ lives in apps-script.gs (always deployed)
// Full name inside the title wins (longest first). Otherwise one person whose first name appears as a word.
function tgpMatch_(title, people) {
  const t = String(title).toLowerCase();
  const named = people.filter(p => p.name && String(p.name).trim().length >= 3);
  const full = named.filter(p => t.indexOf(String(p.name).trim().toLowerCase()) > -1)
    .sort((a, b) => String(b.name).length - String(a.name).length);
  if (full.length) return full[0];
  const first = named.filter(p => {
    const f = String(p.name).trim().split(/\s+/)[0].toLowerCase();
    return f.length >= 3 && new RegExp('(^|[^a-z0-9])' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(t);
  });
  return first.length === 1 ? first[0] : null;
}
// Days until the next birthday (0..365), or null. Accepts 2026-11-24, 24-11, 24/11/1985 or 24 Nov.
function tgpBdIn_(b, td) {
  b = String(b || '').trim().toLowerCase(); if (!b) return null;
  const mn = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, ags: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  let d, mo, m;
  if ((m = b.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { mo = +m[2]; d = +m[3]; }
  else if ((m = b.match(/^(\d{1,2})[-\/.](\d{1,2})/))) { d = +m[1]; mo = +m[2]; }
  else if ((m = b.match(/^(\d{1,2})\s*([a-z]{3})/))) { d = +m[1]; mo = mn[m[2]]; }
  if (!d || !mo) return null;
  const y = new Date(td * 864e5).getUTCFullYear();
  let n = Math.floor(Date.UTC(y, mo - 1, d) / 864e5) - td;
  if (n < 0) n = Math.floor(Date.UTC(y + 1, mo - 1, d) / 864e5) - td;
  return n;
}
// tgSend_ always attaches only the Open HQ button, so the brief sends its own keyboard.
function tgSendMarkup_(kind, text, markup) {
  try {
    const chat = PropertiesService.getScriptProperties().getProperty('TG_CHAT');
    if (!chat) throw new Error('No chat linked yet. Run telegramSetup.');
    tgApi_('sendMessage', { chat_id: chat, text: text, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: markup });
    tgLog_(kind, 'sent', '');
  } catch (e) { tgLog_(kind, 'failed', String(e.message || e)); throw e; }
}

// ---------- text to task ----------
function tgInbox() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return; // another run (or a Sheet save) is busy, the next minute picks it up
  try {
    const p = PropertiesService.getScriptProperties(), chat = p.getProperty('TG_CHAT');
    if (!chat) { tgLog_('inbox', 'failed', 'No chat linked yet. Run telegramSetup.'); return; }
    const off = p.getProperty('TG_OFFSET');
    const body = { timeout: 0, allowed_updates: ['message'] };
    if (off) body.offset = Number(off);
    let ups;
    try { ups = tgApi_('getUpdates', body).result || []; }
    catch (e) { tgLog_('inbox', 'failed', 'getUpdates: ' + (e.message || e)); return; }
    let next = off ? Number(off) : 0;
    ups.forEach(u => {
      next = Math.max(next, u.update_id + 1);
      const m = u.message;
      try {
        if (!m || !m.chat || String(m.chat.id) !== String(chat)) return;
        const text = typeof m.text === 'string' ? m.text.trim() : '';
        if (!m.text) { tgpReply_(chat, 'I can only add text messages as tasks for now.'); return; }
        if (!text || text.charAt(0) === '/') return;
        const now = new Date();
        const td = tgDn_(Utilities.formatDate(now, TG_TZ, 'yyyy-MM-dd'));
        const hour = Number(Utilities.formatDate(now, TG_TZ, 'H'));
        const q = tgParse_(text, td, hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening');
        tgpAddTask_(q, td);
        tgLog_('inbox', 'added', q.t);
        tgpReply_(chat, 'Added: ' + q.t + ' · ' + tgpWhen_(q, td));
      } catch (e) {
        tgLog_('inbox', 'failed', String(e.message || e));
        try { tgpReply_(chat, 'Could not add that task: ' + String(e.message || e).slice(0, 120)); } catch (e2) { /* already logged */ }
      }
    });
    if (next) p.setProperty('TG_OFFSET', String(next));
  } finally { lock.releaseLock(); }
}
function tgpReply_(chat, text) { tgApi_('sendMessage', { chat_id: chat, text: text, disable_web_page_preview: true }); }
function tgpWhen_(q, td) {
  if (q.day === null) return 'No date';
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dt = new Date(q.day * 864e5);
  const d = q.day === td ? 'Today' : q.day === td + 1 ? 'Tomorrow' : WD[dt.getUTCDay()] + ' ' + dt.getUTCDate() + ' ' + MON[dt.getUTCMonth()];
  return d + (q.at ? ' ' + q.at : '');
}
// Appends one row to the tasks tab in HQ's own format: day is the day number (days since 1970-01-01), done is text false.
// No date column is written: HQ re-saves the whole tab whenever it sees one, so it would loop.
// Columns are matched by the header HQ already wrote. A column that is missing is added at the end. Dates stay text.
function tgpAddTask_(q, td) {
  const s = sh_('tasks');
  const want = ['id', 't', 'day', 'part', 'dur', 'at', 'ic', 'c', 'done'];
  let head = s.getLastRow() >= 1 ? s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getValues()[0].map(x => String(x).trim()) : [];
  if (!head.some(x => x)) head = [];
  want.forEach(k => { if (head.indexOf(k) < 0) head.push(k); });
  s.getRange(1, 1, 1, head.length).setNumberFormat('@').setValues([head]);
  const val = {
    id: String(Date.now()), t: q.t, day: q.day === null ? '' : String(q.day),
    part: q.part, dur: '15m', at: q.at || '', ic: 'spark', c: 'sand', done: 'false'
  };
  const row = head.map(k => val[k] == null ? '' : val[k]);
  const r = s.getLastRow() + 1;
  s.getRange(r, 1, 1, head.length).setNumberFormat('@').setValues([row]);
}

// Same rules as quickParse in HQ: today/tomorrow/lusa, weekday names (English and Indonesian), 3/12, 3 dec,
// times like 3pm, 15.00, jam 3. Returns { t, day (day number or null), at ('HH.MM' or ''), part }.
function tgParse_(text, td, nowPart) {
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
  const WDAYS = { sun: 0, sunday: 0, minggu: 0, mon: 1, monday: 1, senin: 1, tue: 2, tues: 2, tuesday: 2, selasa: 2, wed: 3, wednesday: 3, rabu: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, kamis: 4, fri: 5, friday: 5, jumat: 5, sat: 6, saturday: 6, sabtu: 6 };
  let s = ' ' + String(text || '').trim() + ' ', day = null, at = '', m;
  const ytd = new Date(td * 864e5).getUTCFullYear(), wdToday = (td + 4) % 7;
  const cut = re => { const r = re.exec(s); if (r) s = s.slice(0, r.index) + ' ' + s.slice(r.index + r[0].length); return r; };
  const dnum = (y, mo, d) => Math.floor(Date.UTC(y, mo - 1, d) / 864e5);
  const dre = /\s(\d{1,2})[\/\-](\d{1,2})(?=\s)/, mre = /\s(\d{1,2})\s*(jan|feb|mar|apr|may|mei|jun|jul|aug|agu|agt|sep|oct|okt|nov|dec|des)[a-z]*(?=\s)/i;
  let dd = 0, mo = 0;
  const okd = (d, mon) => d >= 1 && mon >= 1 && mon <= 12 && new Date(Date.UTC(ytd, mon - 1, d)).getUTCDate() === d;
  if ((m = dre.exec(s)) && okd(+m[1], +m[2])) { dd = +m[1]; mo = +m[2]; cut(dre); }
  else if ((m = mre.exec(s)) && okd(+m[1], MONTHS[m[2].toLowerCase()])) { dd = +m[1]; mo = MONTHS[m[2].toLowerCase()]; cut(mre); }
  if (dd) { day = dnum(ytd, mo, dd); if (day < td) day = dnum(ytd + 1, mo, dd); }
  let hh = null, mm = 0;
  if ((m = cut(/\s(?:jam\s+|pukul\s+)?(\d{1,2})[.:](\d{2})\s*(am|pm)?(?=\s)/i))) {
    hh = +m[1]; mm = +m[2];
    if (m[3]) { const pm = m[3].toLowerCase() === 'pm'; if (hh === 12) hh = pm ? 12 : 0; else if (pm) hh += 12; }
  } else if ((m = cut(/\s(\d{1,2})\s*(am|pm)(?=\s)/i))) {
    hh = +m[1]; const pm = m[2].toLowerCase() === 'pm'; if (hh === 12) hh = pm ? 12 : 0; else if (pm) hh += 12;
  } else if ((m = cut(/\s(?:jam|pukul)\s+(\d{1,2})(?:[.:](\d{2}))?(?=\s)/i))) {
    hh = +m[1]; mm = +(m[2] || 0); if (hh >= 1 && hh <= 6) hh += 12;
  }
  if (hh !== null && (hh > 23 || mm > 59)) { hh = null; mm = 0; }
  if (hh !== null) at = ('0' + hh).slice(-2) + '.' + ('0' + mm).slice(-2);
  if (cut(/\s(?:today|hari ini)(?=\s)/i) && day === null) day = td;
  if (cut(/\s(?:tomorrow|tmrw|besok)(?=\s)/i) && day === null) day = td + 1;
  if (cut(/\slusa(?=\s)/i) && day === null) day = td + 2;
  if ((m = cut(/\s(this\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|minggu|senin|selasa|rabu|kamis|jumat|sabtu|tues|thurs|thur|sun|mon|tue|wed|thu|fri|sat)(?=\s)/i))) {
    if (day === null) { let n = (WDAYS[m[2].toLowerCase()] - wdToday + 7) % 7; if (n === 0 && !m[1]) n = 7; day = td + n; }
  }
  if (day === null && at) day = td;
  const part = at ? (+at.slice(0, 2) < 12 ? 'morning' : +at.slice(0, 2) < 17 ? 'afternoon' : 'evening') : (day === td ? nowPart : 'morning');
  let t = s.replace(/\s+/g, ' ').trim().replace(/^(?:at|on|by|pada|pukul|jam)\s+/i, '').replace(/\s+(?:at|on|by|pada|pukul|jam)$/i, '').replace(/^[\s,.\-]+|[\s,.\-]+$/g, '');
  if (!t) t = String(text || '').trim();
  return { t: t.charAt(0).toUpperCase() + t.slice(1), day: day, at: at, part: part };
}
