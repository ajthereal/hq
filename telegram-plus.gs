// HQ meeting briefs: a short brief about 15 minutes before each calendar event, as an HQ push and a line in HQ Chat, Meetings.
// (The file keeps its old name telegram-plus. Telegram itself is gone: the bot and the text-to-task inbox were removed on 14 Dec 2026.)
// 1. Paste this whole file over the old telegram-plus file and save. It needs no token or Sheet ID.
// 2. Run hqAuditSetup (in automations) once, or tgPlusSetup on its own. You get a line in HQ Chat.

const TGP_JOBS = ['tgBriefCheck', 'tgInbox']; // tgInbox is listed only so an old trigger for it is removed
const TGP_WINDOW_MIN = 8, TGP_WINDOW_MAX = 15; // an event is briefed once, when it first falls inside this many minutes from now

// silent true (used by hqAuditSetup) skips the confirmation line.
function tgPlusSetup(silent) {
  ScriptApp.getProjectTriggers().forEach(t => { if (TGP_JOBS.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tgBriefCheck').timeBased().everyMinutes(5).create();
  if (silent !== true) hqChat('meetings', 'Meeting briefs are on', 'I send a brief about 15 minutes before each calendar event.', '?go=chat:meetings', false);
}

// ---------- meeting brief ----------
function tgBriefCheck() {
  const now = new Date(), p = PropertiesService.getScriptProperties();
  const lo = now.getTime() + TGP_WINDOW_MIN * 60000, hi = now.getTime() + TGP_WINDOW_MAX * 60000;
  tgpPrune_(p, now.getTime());
  let events = [];
  try {
    events = CalendarApp.getDefaultCalendar().getEvents(now, new Date(hi + 60000))
      .filter(e => !e.isAllDayEvent() && e.getStartTime().getTime() > lo && e.getStartTime().getTime() <= hi);
  } catch (e) { tgpFail_('calendar', e); return; }
  if (!events.length) return;
  let people = [];
  try { people = read_('people'); } catch (e) { tgpFail_('people tab', e); }
  events.forEach(ev => {
    const key = 'TGB_' + ev.getId() + '_' + ev.getStartTime().getTime();
    const pkey = 'TGB_P' + ev.getId() + '_' + ev.getStartTime().getTime(); // set once the push went out
    if (p.getProperty(pkey)) return;
    const mins = Math.max(1, Math.round((ev.getStartTime().getTime() - now.getTime()) / 60000));
    try {
      const m = tgpBrief_(ev, mins, people);
      // one live push, and the key stops it from repeating every 5 minutes
      const ok = hqChat('meetings', m.title, m.body, m.url, true);
      if (ok !== false) { p.setProperty(pkey, '1'); p.setProperty(key, '1'); }
    } catch (e) { tgpFail_('brief for ' + (ev.getTitle() || 'an event'), e); }
  });
}
// A failed brief goes to HQ Chat, System, once per day for the same reason (this runs every 5 minutes, so no repeats).
function tgpFail_(what, e) {
  const why = 'Meeting brief failed (' + what + '): ' + String((e && e.message) || e).slice(0, 200);
  const p = PropertiesService.getScriptProperties(), k = Utilities.formatDate(new Date(), TG_TZ, 'yyyy-MM-dd') + ' ' + why;
  if (p.getProperty('TGP_LASTFAIL') === k) return;
  p.setProperty('TGP_LASTFAIL', k.slice(0, 400));
  try { hqChat('system', 'Meeting brief failed', why, '?go=chat:system', false); } catch (e2) { Logger.log(why + ' (and HQ Chat failed: ' + e2 + ')'); }
}
function tgpPrune_(p, nowMs) {
  const all = p.getProperties();
  Object.keys(all).forEach(k => {
    if (k.indexOf('TGB_') !== 0) return;
    const start = Number(k.slice(k.lastIndexOf('_') + 1));
    if (!start || start < nowMs - 86400000) p.deleteProperty(k);
  });
}
// The push: title "In 12 min · 14.00 Event", body the matched person's stage and next step, or the place.
function tgpBrief_(ev, mins, people) {
  const title = ev.getTitle() || 'Event', loc = ev.getLocation() || '';
  const hm = Utilities.formatDate(ev.getStartTime(), TG_TZ, 'HH.mm');
  const p = tgpMatch_(title, people);
  const body = p ? [String(p.name).trim() + ' · ' + (p.stage || 'No stage'), p.nextAction ? 'Next step: ' + String(p.nextAction).replace(/\s+/g, ' ').trim() : 'Goal: ' + tgpGoal_(p.stage || '')].join('\n') : (loc ? loc : 'Starts at ' + hm);
  return { title: 'In ' + mins + ' min · ' + hm + ' ' + title, body: body, url: p && p.id ? '?go=person:' + encodeURIComponent(p.id) : '?go=today' };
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
