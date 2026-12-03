// HQ notifications: Web Push to HQ on your iPhone and iPad (HQ must be added to the Home Screen).
// 1. In your Apps Script project add a new file, name it notify (next to apps-script, telegram, telegram-plus, automations).
// 2. Paste this whole file in and save. The two constants below come filled in the copy Claude sends you.
// 3. Choose notifySetup in the function menu and press Run once. It adds the 09:00 follow-up push and tests the push server.
// 4. Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy, so HQ can save this device.
// Then in HQ: More > Settings > Notifications > Turn on, and Send test.
//
// How it works: HQ saves each device's push address in the tab "pushsubs". hqNotify() sends one notification to every
// device through a small Supabase function (hq-push) and logs it in the tab "notifs" (append only, never overwritten).
// Quiet hours 22:00 to 07:00 (Jakarta): notifications are skipped (logged as skipped) unless they are urgent, like meeting briefs.

const HQP_URL = 'PASTE-HQ-PUSH-URL';       // https://<project>.supabase.co/functions/v1/hq-push
const HQP_SECRET = 'PASTE-HQ-PUSH-SECRET'; // never put this in GitHub
const HQP_TZ = 'Asia/Jakarta', HQP_APP = 'https://ajthereal.github.io/hq/';
const HQP_JOBS = ['hqFollowupPush'];
const HQP_FU_CAP = 5; // follow-up notifications per day at most

function notifySetup() {
  if (HQP_URL.indexOf('PASTE') === 0 || HQP_SECRET.indexOf('PASTE') === 0) throw new Error('The push URL and secret at the top of notify.gs are still empty. Paste the filled copy Claude sent you.');
  ScriptApp.getProjectTriggers().forEach(t => { if (HQP_JOBS.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hqFollowupPush').timeBased().everyDays(1).atHour(9).nearMinute(0).inTimezone(HQP_TZ).create();
  hqpSheet_('pushsubs'); hqpSheet_('notifs');
  const r = hqpCall_([], 'test', '', '', '');
  if (r.error) throw new Error('Push server did not answer right: ' + r.error);
  Logger.log('Notifications are set up. Push server OK. Devices saved: ' + hqpSubs_().length + '. Follow-up push runs daily around 09:00.');
}

// ---------- the one function everything calls ----------
// opts: {urgent: true} sends even in quiet hours.
function hqNotify(title, body, url, tag, opts) {
  opts = opts || {};
  title = String(title || 'HQ').slice(0, 120); body = String(body || '').slice(0, 400); url = hqpUrl_(url); tag = String(tag || '');
  try {
    if (!opts.urgent && hqpQuiet_()) { hqpLog_(title, body, url, 'skipped', 'quiet hours 22:00-07:00'); return { sent: 0, skipped: 'quiet' }; }
    if (HQP_URL.indexOf('PASTE') === 0) throw new Error('push URL is not set in notify.gs');
    const subs = hqpSubs_();
    if (!subs.length) { hqpLog_(title, body, url, 'failed', 'no device has notifications on'); return { sent: 0, error: 'no devices' }; }
    const r = hqpCall_(subs.map(s => ({ endpoint: s.endpoint, keys: s.keys })), title, body, url, tag);
    if (r.error) throw new Error(r.error);
    if (r.gone && r.gone.length) hqpRemove_(r.gone);
    if (r.sent) hqpTouch_(subs.filter(s => (r.gone || []).indexOf(s.endpoint) < 0).map(s => s.endpoint));
    const why = [(r.errors || []).join('; '), r.gone && r.gone.length ? r.gone.length + ' old device removed' : ''].filter(String).join('. ');
    hqpLog_(title, body, url, r.sent ? 'sent' : 'failed', (r.sent ? r.sent + ' device' + (r.sent === 1 ? '' : 's') : 'reached no device') + (why ? '. ' + why : ''));
    return r;
  } catch (e) {
    hqpLog_(title, body, url, 'failed', String(e.message || e));
    return { sent: 0, error: String(e.message || e) };
  }
}

// ---------- doPost actions from HQ: pushsub (add/remove a device) and pushtest ----------
// In apps-script.gs doPost, right after the token check:
//   if (b.action === 'pushsub' || b.action === 'pushtest') { try { return json_(notifyAction_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
function notifyAction_(b) {
  if (b.action === 'pushtest') {
    const r = hqNotify('HQ test', 'Notifications work on this device. Tap to open Today.', '?go=today', 'test-' + Date.now(), { urgent: true });
    return r.error ? { error: 'push', message: r.error } : { ok: true, sent: r.sent || 0, gone: (r.gone || []).length, errors: r.errors || [] };
  }
  const s = b.sub || {};
  if (!s.endpoint || !/^https:\/\//.test(s.endpoint)) return { error: 'bad-request', message: 'no push address' };
  ss_();
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    if (b.op === 'remove') { hqpRemove_([s.endpoint]); return { ok: true }; }
    if (!s.keys || !s.keys.p256dh || !s.keys.auth) return { error: 'bad-request', message: 'push keys missing' };
    const sh = hqpSheet_('pushsubs'), v = sh.getDataRange().getValues(), now = hqpNow_();
    for (let i = 1; i < v.length; i++) if (String(v[i][1]) === s.endpoint) {
      sh.getRange(i + 1, 3, 1, 2).setNumberFormat('@').setValues([[JSON.stringify(s.keys), String(b.device || v[i][3] || '')]]);
      return { ok: true, id: String(v[i][0]) };
    }
    const id = 'ps' + Date.now().toString(36);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 6).setNumberFormat('@').setValues([[id, s.endpoint, JSON.stringify(s.keys), String(b.device || ''), now, '']]);
    return { ok: true, id: id };
  } finally { lock.releaseLock(); }
}

// ---------- follow-ups: once a day, one notification per person due today in the Queue ----------
// Same idea as the Queue in HQ: next date today or earlier, not waiting on a reply, not Not Now. Hot first, then the oldest date.
function hqFollowupPush() {
  const today = Utilities.formatDate(new Date(), HQP_TZ, 'yyyy-MM-dd');
  let ppl = [];
  try { ppl = read_('people'); } catch (e) { hqpLog_('Follow-ups', '', HQP_APP, 'failed', 'people tab: ' + (e.message || e)); return; }
  const due = ppl.filter(p => p.name && /^\d{4}-\d{2}-\d{2}/.test(String(p.nextDate)) && String(p.nextDate).slice(0, 10) <= today &&
    String(p.waiting) !== '1' && p.stage !== 'Not Now')
    .sort((a, b) => ((b.hot === 'true') - (a.hot === 'true')) || String(b.nextDate).localeCompare(String(a.nextDate)));
  // today's first, then the most recent overdue (very old ones are usually a pile, not a follow-up)
  due.slice(0, HQP_FU_CAP).forEach(p => {
    const name = String(p.name).trim(), over = String(p.nextDate).slice(0, 10) < today;
    const body = [p.stage || '', p.nextAction ? 'Next step: ' + String(p.nextAction).replace(/\s+/g, ' ').trim() : (over ? 'Follow-up is overdue' : 'Follow-up is due today')].filter(String).join(' · ');
    hqNotify('Follow up with ' + name, body, '?go=person:' + encodeURIComponent(p.id || ''), 'fu-' + (p.id || name) + '-' + today);
  });
}

// ---------- helpers ----------
function hqpUrl_(u) { u = String(u || ''); if (/^https?:\/\//.test(u)) return u; return HQP_APP + (u.charAt(0) === '?' ? u : (u ? '?' + u : '?go=today')); }
function hqpNow_() { return Utilities.formatDate(new Date(), HQP_TZ, 'yyyy-MM-dd HH:mm'); }
function hqpQuiet_() { const h = +Utilities.formatDate(new Date(), HQP_TZ, 'H'); return h >= 22 || h < 7; }
function hqpSheet_(n) {
  const H = { pushsubs: ['id', 'endpoint', 'keys', 'device', 'added', 'lastOk'], notifs: ['time', 'title', 'body', 'url', 'status', 'reason'] }[n];
  const s = sh_(n);
  if (s.getLastRow() < 1) s.getRange(1, 1, 1, H.length).setValues([H]);
  return s;
}
function hqpSubs_() {
  return read_('pushsubs').filter(r => r.endpoint).map(r => { let k = null; try { k = JSON.parse(r.keys); } catch (e) {} return { endpoint: r.endpoint, keys: k }; })
    .filter(s => s.keys && s.keys.p256dh && s.keys.auth);
}
function hqpCall_(subs, title, body, url, tag) {
  const r = UrlFetchApp.fetch(HQP_URL, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ secret: HQP_SECRET, subs: subs, title: title, body: body, url: url, tag: tag }) });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (r.getResponseCode() !== 200) return { error: (j.error || 'HTTP ' + r.getResponseCode()) + (r.getResponseCode() === 401 ? ' (the secret in notify.gs does not match the push server)' : '') };
  return j;
}
function hqpRemove_(endpoints) {
  const sh = hqpSheet_('pushsubs'), v = sh.getDataRange().getValues();
  for (let i = v.length - 1; i >= 1; i--) if (endpoints.indexOf(String(v[i][1])) > -1) sh.deleteRow(i + 1);
}
function hqpTouch_(endpoints) {
  const sh = hqpSheet_('pushsubs'), v = sh.getDataRange().getValues(), now = hqpNow_();
  for (let i = 1; i < v.length; i++) if (endpoints.indexOf(String(v[i][1])) > -1) sh.getRange(i + 1, 6).setNumberFormat('@').setValue(now);
}
function hqpLog_(title, body, url, status, reason) {
  try {
    const s = hqpSheet_('notifs');
    s.getRange(s.getLastRow() + 1, 1, 1, 6).setNumberFormat('@').setValues([[hqpNow_(), title, body, url, status, String(reason || '').slice(0, 200)]]);
  } catch (e) { Logger.log('notifs log failed: ' + e); }
}
