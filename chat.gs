// HQ Chat: every message HQ sends you lands in the Chat tab in HQ. Only a few of them also buzz your phone.
// Paste steps (iPhone, no computer):
// 1. Open script.google.com, your HQ project. Add a new file and name it chat (next to notify, telegram, automations).
// 2. Paste this whole file in and save.
// 3. Paste the new automations.gs and telegram-plus.gs from the copy Claude sent you over the old ones.
// 4. Choose chatSetup in the function menu and press Run once. You get a test message in HQ, Chat.
// No redeploy needed. Do not touch notify.gs or telegram.gs, they stay as they are.
//
// How it works: hqChat() writes a row in the tab "notifs" (time, title, body, url, status, reason, kind).
// Live push (buzz) goes through hqNotify() in notify.gs, which writes that same row. Quiet messages get status "chat".
// Kinds (threads in HQ): leads, meetings, monitoring, system, daily.

const HQC_TZ = 'Asia/Jakarta';
const HQC_KINDS = ['leads', 'meetings', 'monitoring', 'system', 'daily'];
const HQC_OLD_JOBS = ['hqFollowupPush', 'tgMorning', 'tgMidday', 'tgEvening'];

// Returns true when the message is in HQ Chat (and, if push was asked, the phone push went out). Returns false if the push failed.
// Throws when the row itself could not be written to the notifs tab, so a broken Sheet is never silent. Callers that must keep going catch it.
function hqChat(kind, title, body, url, push) {
  kind = HQC_KINDS.indexOf(kind) > -1 ? kind : 'system';
  title = hqcPlain_(title).slice(0, 120) || 'HQ';
  body = hqcPlain_(body);
  url = url || '?go=chat:' + kind;
  let pushed = true;
  if (push && typeof hqNotify === 'function') {
    try {
      const b = body.slice(0, 400);
      const r = hqNotify(title, b, url, 'chat-' + kind + '-' + Date.now());
      pushed = !!(r && !r.error && r.sent);
      hqcTagKind_(title, b, kind); // hqNotify has just logged the row, now say which thread it belongs to
    } catch (e) {
      Logger.log('hqChat push failed: ' + e);
      pushed = false;
      hqcAppend_(title, body, url, 'failed', 'push error: ' + String((e && e.message) || e).slice(0, 150), kind);
    }
    return pushed;
  }
  if (push) { hqcAppend_(title, body, url, 'failed', 'notify.gs is not in the project, so no push was sent', kind); return false; }
  hqcAppend_(title, body, url, 'chat', '', kind);
  return true;
}

function chatSetup() {
  let gone = 0;
  ScriptApp.getProjectTriggers().forEach(t => { if (HQC_OLD_JOBS.indexOf(t.getHandlerFunction()) > -1) { ScriptApp.deleteTrigger(t); gone++; } });
  hqcSheet_();
  const ok = hqChat('system', 'Chat is on', 'Notifications now land in HQ Chat.', '?go=chat', false);
  Logger.log('Chat is set up. Removed ' + gone + ' old digest trigger' + (gone === 1 ? '' : 's') + ' (follow-up push and the three Telegram digests). Test message ' + (ok ? 'written, open HQ and tap Chat.' : 'failed, see the log above.'));
}

// ---------- helpers ----------
function hqcPlain_(s) {
  return String(s == null ? '' : s)
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .trim();
}
function hqcNow_() { return Utilities.formatDate(new Date(), HQC_TZ, 'yyyy-MM-dd HH:mm'); }
function hqcUrl_(u) { return typeof hqpUrl_ === 'function' ? hqpUrl_(u) : String(u || ''); }
// The notifs tab with a 7th header cell "kind".
function hqcSheet_() {
  const s = typeof hqpSheet_ === 'function' ? hqpSheet_('notifs') : sh_('notifs');
  if (s.getLastRow() < 1) s.getRange(1, 1, 1, 7).setValues([['time', 'title', 'body', 'url', 'status', 'reason', 'kind']]);
  else if (String(s.getRange(1, 7).getValue()).trim() !== 'kind') s.getRange(1, 7).setValue('kind');
  return s;
}
function hqcAppend_(title, body, url, status, reason, kind) {
  let lock = null;
  try {
    lock = LockService.getScriptLock(); lock.tryLock(20000);
    const s = hqcSheet_();
    s.getRange(s.getLastRow() + 1, 1, 1, 7).setNumberFormat('@').setValues([[hqcNow_(), title, String(body).slice(0, 1500), hqcUrl_(url), status, String(reason || '').slice(0, 200), kind]]);
  } catch (e) { Logger.log('hqChat could not write the row: ' + e); throw new Error('HQ Chat could not write to the notifs tab: ' + String((e && e.message) || e)); }
  finally { try { if (lock) lock.releaseLock(); } catch (e2) {} }
}
function hqcTagKind_(title, body, kind) {
  let lock = null;
  try {
    lock = LockService.getScriptLock(); lock.tryLock(20000);
    const s = hqcSheet_(), last = s.getLastRow();
    if (last < 2) return;
    const n = Math.min(40, last - 1), top = last - n + 1;
    const v = s.getRange(top, 1, n, 7).getValues();
    for (let i = v.length - 1; i >= 0; i--) {
      if (String(v[i][1]) === title && String(v[i][2]) === body && String(v[i][6]).trim() === '') { s.getRange(top + i, 7).setNumberFormat('@').setValue(kind); return; }
    }
    Logger.log('hqChat: pushed row not found to tag as ' + kind);
  } catch (e) { Logger.log('hqChat could not tag the row: ' + e); }
  finally { try { if (lock) lock.releaseLock(); } catch (e2) {} }
}
