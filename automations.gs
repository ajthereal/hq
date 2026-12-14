// WHAT'S NEW (14 Dec 2026): Telegram is gone, every message goes to HQ Chat. Quiz leads sync every 10 minutes.
// After pasting all files, pick hqAuditSetup and tap Run once: it clears old triggers and sets the jobs again.
// Earlier (10 Dec 2026): quiz leads sync, William's leads count as Tien, a ready WhatsApp opener
// for each of your own leads (tap the push), chase reminders for leads you have not contacted (leadChase), one evening
// summary of team leads instead of a message every run (teamLeadsEvening), speed-to-lead in the Monday digest, and a
// Sunday Team digest in HQ Chat, Monitoring (teamDigest).
// To update: paste this whole file over the old automations file, save, pick automationsSetup and tap Run once. No redeploy needed.
//
// HQ automations: free, rule-based jobs that replace the paid AI routines. No AI is called anywhere in this file.
// Add this as a third file ("automations") in the same Apps Script project as apps-script.gs and telegram.gs.
// It reuses ss_(), sh_(), read_() and tgEsc_() from those files, and hqChat() from chat.gs.
//
// SETUP (iPhone or iPad, Safari, script.google.com):
// 1. Open your HQ Apps Script project. Tap the + next to Files, choose Script, name it "automations".
// 2. Paste this whole file into it and save.
// 3. Left menu, Project Settings, Script Properties, Add script property:
//      GITHUB_TOKEN = a GitHub token that can read and write your private repos
//      (a fine-grained token with Contents: read and write). Needed only for jobs 6 and 7.
//    Without it the inbox and backup jobs just send you one HQ Chat line saying so. Everything else works without it.
// 4. Go back to the editor, pick automationsSetup in the function menu, tap Run. Approve the permissions
//    (Gmail, Calendar, Drive, Sheets, external requests). You get a line in HQ Chat when it is done.
// 5. If a job ever breaks, you get an HQ Chat line "<job> failed: <why>" and Google's own failure email. Nothing fails silently.
// Running automationsSetup again is safe: it only replaces this file's own triggers.
//
// Jobs and times (Asia/Jakarta):
//   quizLeadsSync   every 10 min   Cek Sinyal Badan leads into HQ people, push with a WhatsApp opener for your own leads
//   leadChase       every 30 min   reminds you (max 2 pushes per lead) when your own quiz lead is not contacted yet
//   teamLeadsEvening daily 21:00   one quiet summary of today's leads for other coaches
//   quizLeadsDigest Monday 08:40   last week's quiz leads by coach, plus your speed to lead
//   teamDigest      Sunday 09:13   org, legs, meetings and BR chase vs last month and the +10% target
//   statementWatch  daily 10:15    credit card statement emails (never opens attachments)
//   pscCoach        daily 21:10    10K PSV pace, pending list, top 3 moves
//   journalDraft    daily 22:00    tonight's journal draft in the journaldraft tab
//   inboxToBrain    daily 21:50    HQ inbox notes into GitHub ajthereal/Brain inbox/inbox.md
//   brainBackup     Sunday 03:00   zip backups of three GitHub repos into Drive "Brain backups"
//   devotion        daily 06:14    Psalm of the day, one question, one prayer prompt
//   instagramNudge  daily 11:45    Story idea (and Reel on Mon, Wed, Fri)
//   teamNudge       daily 09:30    Monitoring nudges, sent only when something needs you (also as HQ pushes with notify.gs)

const AU_TZ = 'Asia/Jakarta';
const AU_QUIZ_ID = '1yHdiK7L0D8T37zbj6ZB-NBk6dZMbjvdrdQKgliL9ZsQ';
const AU_URL = 'https://hq.alvacy.com/';
const AU_PSV_SCOPE = 'PT. ALVACY HANA UTAMA';
const AU_JOBS = ['quizLeadsSync', 'quizLeadsDigest', 'statementWatch', 'pscCoach', 'journalDraft', 'inboxToBrain', 'brainBackup', 'devotion', 'instagramNudge', 'teamNudge',
  'leadChase', 'teamLeadsEvening', 'teamDigest'];

// ---------- setup ----------
// silent true (used by hqAuditSetup) skips the "Automations are on" line.
function automationsSetup(silent) {
  ScriptApp.getProjectTriggers().forEach(t => { if (AU_JOBS.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  const daily = (fn, h, m) => ScriptApp.newTrigger(fn).timeBased().everyDays(1).atHour(h).nearMinute(m).inTimezone(AU_TZ).create();
  ScriptApp.newTrigger('quizLeadsSync').timeBased().everyMinutes(10).create();
  ScriptApp.newTrigger('leadChase').timeBased().everyMinutes(30).create();
  daily('teamLeadsEvening', 21, 0);
  ScriptApp.newTrigger('teamDigest').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(9).nearMinute(13).inTimezone(AU_TZ).create();
  ScriptApp.newTrigger('quizLeadsDigest').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).nearMinute(40).inTimezone(AU_TZ).create();
  daily('statementWatch', 10, 15);
  daily('pscCoach', 21, 10);
  daily('journalDraft', 22, 0);
  daily('inboxToBrain', 21, 50);
  ScriptApp.newTrigger('brainBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).nearMinute(0).inTimezone(AU_TZ).create();
  daily('devotion', 6, 14);
  daily('instagramNudge', 11, 45);
  daily('teamNudge', 9, 30);
  if (silent !== true) au_chat_('auto', 'system', 'Automations are on', 'Automations are on: ' + AU_JOBS.length + ' jobs scheduled. Quiz leads sync every 10 minutes, lead chase every 30 minutes.', false);
}

// Run once after pasting the 14 Dec files. Safe to run again.
// 1. Deletes every trigger whose function is gone (the old Telegram inbox and digests, the follow-up push, anything else removed).
// 2. Sets the automation and meeting brief triggers again (each setup first removes its own, so nothing doubles).
// 3. Sends one quiet line to HQ Chat, System, with the triggers that are now scheduled.
const AU_GONE = ['tgInbox', 'tgMorning', 'tgMidday', 'tgEvening', 'hqFollowupPush'];
function hqAuditSetup() {
  const g = typeof globalThis !== 'undefined' ? globalThis : this, gone = [];
  ScriptApp.getProjectTriggers().forEach(t => {
    const fn = t.getHandlerFunction();
    if (AU_GONE.indexOf(fn) > -1 || typeof g[fn] !== 'function') { ScriptApp.deleteTrigger(t); gone.push(fn); }
  });
  automationsSetup(true);
  if (typeof g.tgPlusSetup === 'function') g.tgPlusSetup(true);
  const count = {};
  ScriptApp.getProjectTriggers().forEach(t => { const fn = t.getHandlerFunction(); count[fn] = (count[fn] || 0) + 1; });
  const list = Object.keys(count).sort().map(k => k + (count[k] > 1 ? ' x' + count[k] : '')).join(', ');
  const line = 'Triggers set: ' + list + '.' + (gone.length ? ' Removed old: ' + gone.join(', ') + '.' : ' Nothing old to remove.');
  Logger.log(line);
  hqChat('system', 'Triggers set', line, '?go=chat:system', false);
}

// ---------- shared helpers ----------
function au_run_(name, fn) {
  try { fn(); }
  catch (e) {
    const why = String((e && e.message) || e).slice(0, 300);
    try { au_chat_('auto', 'system', name + ' failed', tgEsc_(name + ' failed: ' + why), true, '?go=chat'); } catch (e2) { Logger.log(name + ' failed: ' + why + ' (and the message failed: ' + e2 + ')'); }
    throw e; // so Google's own "trigger failed" email goes out too
  }
}
// One door for outbound messages: HQ Chat (chat.gs). tgKind is no longer used, it stays so the calls did not change.
// text may hold simple HTML (hqChat strips the tags). push true buzzes the phone.
function au_chat_(tgKind, kind, title, text, push, url) {
  if (typeof hqChat !== 'function') throw new Error('chat.gs is not in the project, so the message "' + title + '" could not be sent');
  hqChat(kind, title, text, url || '?go=chat:' + kind, !!push);
}
function au_fmt_(d, p) { return Utilities.formatDate(d, AU_TZ, p); }
function au_today_() { return au_fmt_(new Date(), 'yyyy-MM-dd'); }
function au_dn_(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; }
function au_iso_(dn) { const d = new Date(dn * 864e5); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
// Same number rules as HQ's nf(): "1.234,5", "1,234.5", "12,5".
function au_num_(s) {
  s = String(s == null ? '' : s).trim().replace(/\s/g, ''); if (s === '') return 0;
  if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.indexOf(',') > -1 && s.indexOf('.') < 0) s = s.replace(',', '.');
  const n = Number(s); return isNaN(n) ? 0 : n;
}
function au_n_(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function au_one_(v) { return String(v == null ? '' : v).replace(/\s*[\r\n]+\s*/g, ' ').trim(); }
function au_stamp_(v) { return v instanceof Date ? au_fmt_(v, 'yyyy-MM-dd HH:mm') : au_one_(v); }
function au_dayOf_(v) { // yyyy-mm-dd from a Date or a text timestamp (yyyy-mm-dd or dd/mm/yyyy)
  if (v instanceof Date) return au_fmt_(v, 'yyyy-MM-dd');
  const s = String(v || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/); return m ? m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0') : '';
}
function au_digits_(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
function au_phone_(v) { return phone_(v); } // one phone rule, lives in apps-script.gs
function au_token_() { return PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN') || ''; }
function au_gh_(url, extra) {
  const o = Object.assign({ method: 'get', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + au_token_(), Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'hq-automations' } }, extra || {});
  return UrlFetchApp.fetch(url, o);
}
function au_rows_(sheet) { // [headers, ...rows] with raw values
  const v = sheet.getDataRange().getValues(); return v.length ? v : [[]];
}
function au_setCell_(sheet, row, col, val) { sheet.getRange(row, col).setNumberFormat('@').setValue(String(val)); }
// Coach names: William's leads are handled by Tien, so William counts as Tien everywhere.
function au_coach_(raw) { const s = au_one_(raw); return /william/i.test(s) ? 'Tien' : s; }
function au_isOwn_(coach) { const c = String(coach || '').toLowerCase(); return c === 'aj' || c.indexOf('jonathan') > -1; }
// Quiz sheet timestamps: a Date, or text "M/D/YYYY HH:mm:ss" (Jakarta). Returns yyyy-mm-dd or ''.
function au_qday_(v) {
  if (v instanceof Date) return au_fmt_(v, 'yyyy-MM-dd');
  const m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? m[3] + '-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0') : au_dayOf_(v);
}
// "yyyy-MM-dd HH:mm" in Jakarta (UTC+7, no daylight saving) to epoch ms, or null.
function au_ms_(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 7 * 36e5 : null; }
// A tab of HQ Data as objects, [] when the tab does not exist (never creates it).
function au_tab_(name) {
  const s = ss_().getSheetByName(name); if (!s || s.getLastRow() < 2) return [];
  const v = s.getDataRange().getValues(), h = v[0].map(x => String(x).trim());
  return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = r[i] instanceof Date ? au_fmt_(r[i], 'yyyy-MM-dd') : String(r[i]); }); return o; });
}

// ---------- WhatsApp opener for a quiz lead (Indonesian, AJ's own voice) ----------
// Built from the weakest sub-score (lower = worse). Ties go to the first area in this order.
const AU_AREAS = [['Pola makan', 12], ['Energi', 13], ['Tidur & stres', 14], ['Gerak & otot', 15], ['Tren badan', 16]];
const AU_OPENER = {
  'Pola makan': 'Dari jawaban kamu, yang paling keliatan itu pola makan. Jujur dulu aku juga pernah gitu, makan sering telat trus malemnya kalap. Abis anak lahir berat aku naek terus, pdahal porsi gak banyak. Nah ternyata masalahnya bukan di berapa banyak, justru di "jam dan isi piring" yang bikin badan gampang nyimpen lemak.',
  'Energi': 'Dari jawaban kamu, yang paling keliatan itu energi. Dulu aku juga pernah di titik itu, siang uda lemes, kopi terus, pulang kerja gak ada tenaga main sama anak. Trus berat ikut naek. Nah ternyata kalo badan kurang bahan bakar yang pas, dia masuk "Mode Hemat", jadi gampang capek dan lemak justru disimpen.',
  'Tidur & stres': 'Dari jawaban kamu, yang paling keliatan itu tidur dan stres. Jujur dulu aku juga pernah gitu, tidur malem, bangun uda capek. Pdahal makan gak berlebihan tapi berat naek terus. Makanya aku baru ngerti, kalo tidur kurang dan stres tinggi, "hormon lapar" ikut naek dan badan justru susah lepas lemak.',
  'Gerak & otot': 'Dari jawaban kamu, yang paling keliatan itu gerak dan otot. Dulu aku juga pernah gitu, duduk seharian, olahraga cuma niat doang, trus berat naek abis anak-anak lahir. Nah yang jarang orang tau, kalo otot berkurang, "mesin pembakar" badan ikut kecil, jadi makan biasa aja pun gampang jadi lemak.',
  'Tren badan': 'Dari jawaban kamu, yang paling keliatan itu tren badan yang pelan-pelan naek. Dulu aku juga pernah persis gitu, abis anak-anak lahir berat naek tiap tahun, sampe akhirnya aku turun 18 kg dalam 90 hari. Nah jujur, naek pelan gitu justru tanda badan uda "ganti setelan", bukan cuma soal kebanyakan makan.'
};
function au_weakest_(r) {
  let best = null;
  AU_AREAS.forEach(a => { const s = String(r[a[1]] == null ? '' : r[a[1]]).trim(); if (s === '') return; const n = au_num_(s); if (best === null || n < best.n) best = { name: a[0], n: n }; });
  return best ? best.name : 'Energi';
}
function au_opener_(r) {
  const w = au_one_(r[5]).split(' ')[0], name = w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : 'kak';
  const mau = au_one_(r[9]).toLowerCase();
  const meet = /video|online|zoom/.test(mau) ? ' Bisa video call singkat aja, sesuai pilihan kamu tadi.' : (/langsung/.test(mau) ? ' Bisa ketemu langsung juga, sesuai pilihan kamu tadi.' : '');
  return 'Hi ' + name + ', aku AJ, coach kamu dari kuis Cek Sinyal Badan. ' + AU_OPENER[au_weakest_(r)] + ' Mau gak kita bahas hasil kamu bareng?' + meet;
}
function au_wa_(digits, text) { return 'https://wa.me/' + digits + (text ? '?text=' + encodeURIComponent(text) : ''); }

// ---------- 1. quiz leads sync ----------
function quizLeadsSync() { au_run_('quizLeadsSync', au_quizLeadsSync_); }
function au_quizLeadsSync_() {
  const qs = SpreadsheetApp.openById(AU_QUIZ_ID).getSheetByName('Leads');
  if (!qs) throw new Error('tab "Leads" not found in the quiz sheet');
  const last = qs.getLastRow(); if (last < 2) return;
  const data = qs.getRange(1, 1, last, 25).getValues();
  const today = au_today_();
  const own = [], team = [];
  for (let i = 1; i < data.length; i++) {
    const r = data[i];
    if (String(r[2]).trim().toLowerCase() !== 'lead masuk' || String(r[24]).trim() !== '') continue;
    const coach = au_coach_(r[3]);
    const lead = { row: i + 1, r: r, coach: coach, id: '' };
    (au_isOwn_(coach) ? own : team).push(lead);
  }
  if (!own.length && !team.length) return;

  const errs = [], chase = [];
  if (own.length) {
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      const ps = sh_('people'), pv = au_rows_(ps), H = pv[0];
      if (H.indexOf('name') < 0 || H.indexOf('phone') < 0) throw new Error('people tab has no name/phone header');
      const col = k => H.indexOf(k);
      const ppl = pv.slice(1).map((row, idx) => ({ row: idx + 2, v: row.map(String) }));
      const ids = {}; ppl.forEach(p => { ids[p.v[col('id')]] = 1; });
      own.forEach(L => {
        const r = L.r, wa = au_phone_(r[6]), email = au_one_(r[7]).toLowerCase();
        const total = au_one_(r[10]), mau = au_one_(r[9]), nama = au_one_(r[5]) || 'Tanpa nama', ts = au_stamp_(r[0]);
        try {
          const dup = ppl.filter(p => (wa && au_phone_(p.v[col('phone')]) === wa) || (email && col('email') > -1 && String(p.v[col('email')]).trim().toLowerCase() === email))[0];
          if (dup) {
            const set = (k, val) => { if (col(k) < 0) return; au_setCell_(ps, dup.row, col(k) + 1, val); dup.v[col(k)] = String(val); };
            set('nextDate', today);
            set('nextAction', 'Follow up hasil kuis (skor ' + total + '/100, mau ' + mau + ')');
            set('hot', 'true');
            const add = today + ': Isi kuis Cek Sinyal Badan, skor ' + total + '/100 (' + au_one_(r[11]) + '), mau ' + mau;
            const old = String(dup.v[col('notes')] || '').trim();
            set('notes', old ? old + ' · ' + add : add);
            if (email && col('email') > -1 && !String(dup.v[col('email')]).trim()) set('email', au_one_(r[7]));
            if (wa && !String(dup.v[col('phone')]).trim()) set('phone', '+' + wa);
            if (['not now', 'namelist', 'relationship'].indexOf(String(dup.v[col('stage')]).trim().toLowerCase()) > -1) set('stage', 'Prospect');
            L.state = 'sudah ada, diupdate'; L.id = String(dup.v[col('id')] || '');
          } else {
            let id = au_one_(nama).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'lead';
            if (ids[id]) { const ch = 'abcdefghijklmnopqrstuvwxyz0123456789'; let x = ''; for (let k = 0; k < 4; k++) x += ch.charAt(Math.floor(Math.random() * ch.length)); id = id + '-' + x; }
            ids[id] = 1;
            const notes = 'Cek Sinyal Badan ' + ts + ' · Skor total ' + total + '/100 (' + au_one_(r[11]) + ') · Pola makan ' + au_one_(r[12]) + ', Energi ' + au_one_(r[13]) + ', Tidur & stres ' + au_one_(r[14]) + ', Gerak & otot ' + au_one_(r[15]) + ', Tren badan ' + au_one_(r[16]) +
              ' · Usia ' + au_one_(r[17]) + ', ' + au_one_(r[18]) + ' · Goal: ' + au_one_(r[19]) + ' (mulai: ' + au_one_(r[20]) + ') · Pernah coba: ' + au_one_(r[21]) + ' · Persetujuan dihubungi: ' + au_one_(r[22]) + ' · Sumber: alvacy.com, coach ' + L.coach;
            const rec = { id: id, name: nama, stage: 'Prospect', tags: 'Quiz lead', market: au_one_(r[8]), phone: wa ? '+' + wa : '', nextDate: today,
              nextAction: 'Hubungi via WhatsApp: hasil kuis ' + total + '/100, mau ' + mau, hot: 'true', notes: notes, email: au_one_(r[7]), added: today };
            const out = H.map(k => rec[k] == null ? '' : String(rec[k]));
            const nr = ps.getLastRow() + 1;
            ps.getRange(nr, 1, 1, out.length).setNumberFormat('@').setValues([out]);
            ppl.push({ row: nr, v: out });
            L.state = 'baru'; L.id = id;
          }
          au_setCell_(qs, L.row, 25, 'Ya ' + today); // only after the HQ write worked
          L.nama = nama; L.total = total; L.mau = mau; L.saved = true;
          L.wa = wa; L.area = au_weakest_(r); L.opener = au_opener_(r);
          chase.push(L);
        } catch (e) { errs.push(nama + ': ' + ((e && e.message) || e)); }
      });
      // chase list for leadChase (still inside the lock)
      if (chase.length) {
        try { au_chaseAdd_(chase); } catch (e) { errs.push('chase list (leadchase tab): ' + ((e && e.message) || e)); }
      }
    } finally { lock.releaseLock(); }
  }
  // one live push per new lead of mine, the coach is always in the text
  own.filter(L => L.saved).forEach(L => {
    const coach = L.coach || 'not set';
    const url = L.wa ? au_wa_(L.wa, L.opener) : (L.id ? '?go=person:' + encodeURIComponent(L.id) : '?go=people');
    try {
      au_chat_('leads', 'leads', 'New lead: ' + L.nama, 'Coach ' + coach + ' · score ' + L.total + '/100 · weakest: ' + L.area + ' · wants ' + L.mau +
        (L.wa ? ' · tap to open WhatsApp with your opener' : ' · no WhatsApp number, opener is in HQ Chat'), true, url);
      // quiet copy of the opener, to copy or edit later
      au_chat_('leads', 'leads', 'Opener for ' + L.nama, L.opener + (L.wa ? '\nOpen WhatsApp: ' + au_wa_(L.wa) : '\nNo WhatsApp number in the quiz.'), false, url);
    } catch (e) { errs.push(L.nama + ' saved, but the message failed: ' + ((e && e.message) || e)); }
  });
  // other coaches' leads: no message per run, teamLeadsEvening sends one summary at 21:00
  team.forEach(L => { au_setCell_(qs, L.row, 25, 'Lewati (coach lain)'); }); // after the message went out
  if (errs.length) throw new Error(errs.length + ' lead(s) not saved: ' + errs.join('; '));
}

// ---------- 1b. lead chase ----------
// Tab "leadchase" in HQ Data: one row per own quiz lead. opener is kept so the chase push opens the same WhatsApp text.
const AU_CHASE_H = ['id', 'name', 'phone', 'coach', 'arrived', 'chase1', 'chase2', 'done', 'opener'];
function au_chaseSheet_() {
  const s = sh_('leadchase');
  if (s.getLastRow() < 1) s.getRange(1, 1, 1, AU_CHASE_H.length).setNumberFormat('@').setValues([AU_CHASE_H]);
  let H = s.getRange(1, 1, 1, Math.max(1, s.getLastColumn())).getValues()[0].map(x => String(x).trim());
  AU_CHASE_H.forEach(k => { if (H.indexOf(k) < 0) { s.getRange(1, H.length + 1).setNumberFormat('@').setValue(k); H.push(k); } });
  return { s: s, H: H, col: k => H.indexOf(k) };
}
// Called by quizLeadsSync while it holds the script lock. A lead that already has an open chase row is not added twice.
function au_chaseAdd_(leads) {
  const c = au_chaseSheet_(), v = c.s.getDataRange().getValues(), open = {};
  for (let i = 1; i < v.length; i++) if (String(v[i][c.col('id')]).trim() && !String(v[i][c.col('done')]).trim()) open[String(v[i][c.col('id')]).trim()] = 1;
  const now = au_fmt_(new Date(), 'yyyy-MM-dd HH:mm');
  const rows = leads.filter(L => !L.id || !open[L.id]).map(L => {
    const rec = { id: L.id, name: L.nama, phone: L.wa || '', coach: L.coach, arrived: now, opener: L.opener };
    return c.H.map(k => rec[k] == null ? '' : String(rec[k]));
  });
  if (rows.length) c.s.getRange(c.s.getLastRow() + 1, 1, rows.length, c.H.length).setNumberFormat('@').setValues(rows);
}
function leadChase() { au_run_('leadChase', au_leadChase_); }
function au_leadChase_() {
  const sheet = ss_().getSheetByName('leadchase'); if (!sheet || sheet.getLastRow() < 2) return;
  const nowMs = Date.now(), now = au_fmt_(new Date(), 'yyyy-MM-dd HH:mm'), today = now.slice(0, 10);
  const hm = +now.slice(11, 13) * 60 + +now.slice(14, 16), quiet = hm >= 22 * 60 || hm < 7 * 60 + 30;
  const byId = {}; read_('people').forEach(p => { if (p.id) byId[String(p.id).trim()] = p; });
  const pushes = [];
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const c = au_chaseSheet_(), v = c.s.getDataRange().getValues(), g = (row, k) => c.col(k) < 0 ? '' : String(row[c.col(k)] == null ? '' : row[c.col(k)]).trim();
    const set = (i, k, val) => au_setCell_(c.s, i + 1, c.col(k) + 1, val);
    for (let i = 1; i < v.length; i++) {
      const row = v[i]; if (g(row, 'done')) continue;
      const id = g(row, 'id'), arrived = au_stamp_(row[c.col('arrived')]), aMs = au_ms_(arrived);
      if (aMs == null) { set(i, 'done', 'skipped, no arrival time'); continue; }
      const p = id ? byId[id] : null;
      if (!p) { set(i, 'done', 'not in HQ people ' + today); continue; }
      const lc = String(p.lastContact || '').slice(0, 10), stage = String(p.stage || '').trim().toLowerCase();
      if ((au_dn_(lc) != null && au_dn_(lc) >= au_dn_(arrived.slice(0, 10))) || (stage && stage !== 'prospect')) { set(i, 'done', 'contacted ' + (au_dn_(lc) != null ? lc : today)); continue; }
      if (quiet) continue;
      const name = g(row, 'name') || String(p.name || '').trim() || 'quiz lead', phone = au_digits_(g(row, 'phone'));
      const url = phone ? au_wa_(phone, g(row, 'opener')) : '?go=person:' + encodeURIComponent(id);
      const c1 = au_stamp_(row[c.col('chase1')]);
      if (!c1) {
        // 3 hours after arrival; a mark between 22:00 and 07:00 waits until 07:30
        let due = aMs + 3 * 36e5; const dl = au_fmt_(new Date(due), 'yyyy-MM-dd HH:mm'), dh = +dl.slice(11, 13);
        if (dh >= 22) due = au_ms_(au_iso_(au_dn_(dl) + 1) + ' 07:30'); else if (dh < 7) due = au_ms_(dl.slice(0, 10) + ' 07:30');
        if (nowMs < due) continue;
        set(i, 'chase1', now);
        const h = Math.max(3, Math.round((nowMs - aMs) / 36e5));
        pushes.push(['Still waiting: ' + name, 'Quiz lead from ' + h + ' hours ago, not contacted yet. Fast replies close better. Tap to WhatsApp.', url]);
      } else if (!au_stamp_(row[c.col('chase2')]) && au_dn_(today) > au_dn_(c1.slice(0, 10)) && hm >= 9 * 60) {
        set(i, 'chase2', now); set(i, 'done', 'gave up nudging');
        const d = au_dn_(today) - au_dn_(arrived.slice(0, 10));
        pushes.push(['Last nudge: ' + name, 'Quiz lead from ' + d + (d === 1 ? ' day' : ' days') + ' ago, still not contacted. This is the last reminder. Tap to WhatsApp.', url]);
      }
    }
  } finally { lock.releaseLock(); }
  // pushes after the sheet writes, so a lead is never chased twice
  pushes.forEach(x => au_chat_('leads', 'leads', x[0], tgEsc_(x[1]), true, x[2]));
}

// ---------- 1c. team leads, one evening summary ----------
function teamLeadsEvening() { au_run_('teamLeadsEvening', au_teamLeadsEvening_); }
function au_teamLeadsEvening_() {
  const qs = SpreadsheetApp.openById(AU_QUIZ_ID).getSheetByName('Leads');
  if (!qs) throw new Error('tab "Leads" not found in the quiz sheet');
  const last = qs.getLastRow(); if (last < 2) return;
  const data = qs.getRange(2, 1, last - 1, 25).getValues(), today = au_today_(), by = {};
  let n = 0;
  data.forEach(r => {
    if (String(r[2]).trim().toLowerCase() !== 'lead masuk' || au_qday_(r[0]) !== today) return;
    const coach = au_coach_(r[3]); if (au_isOwn_(coach)) return;
    const k = coach || '(unassigned)'; (by[k] = by[k] || []).push({ name: au_one_(r[5]) || 'Tanpa nama', score: au_one_(r[10]) }); n++;
  });
  if (!n) return;
  const lines = [];
  Object.keys(by).sort((a, b) => by[b].length - by[a].length || a.localeCompare(b)).forEach(k => {
    const ls = by[k], sc = ls.map(l => l.score).filter(s => s !== '').map(au_num_);
    lines.push(tgEsc_(k === '(unassigned)' ? 'Unassigned' : k) + ': ' + ls.length + (sc.length ? ' (avg score ' + Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) + ')' : ''));
    ls.slice(0, 5).forEach(l => lines.push('• ' + tgEsc_(l.name) + ', score ' + tgEsc_(l.score || '?')));
    if (ls.length > 5) lines.push('• and ' + (ls.length - 5) + ' more');
  });
  au_chat_('leads', 'leads', 'Team leads today: ' + n, 'Team leads today: ' + n + '\n' + lines.join('\n'), false, '?go=chat:leads');
}

// ---------- 2. weekly digest ----------
function quizLeadsDigest() { au_run_('quizLeadsDigest', au_quizLeadsDigest_); }
function au_quizLeadsDigest_() {
  const qs = SpreadsheetApp.openById(AU_QUIZ_ID).getSheetByName('Leads');
  if (!qs) throw new Error('tab "Leads" not found in the quiz sheet');
  const last = qs.getLastRow(); const data = last > 1 ? qs.getRange(2, 1, last - 1, 25).getValues() : [];
  const td = au_dn_(au_today_()), wd = Number(au_fmt_(new Date(), 'u'));
  const monThis = td - (wd - 1), s1 = monThis - 7, e1 = monThis - 1, s0 = monThis - 14, e0 = monThis - 8;
  const wk = (s, e) => { const o = { leads: [], done: {}, nLeads: 0, nDone: 0 };
    data.forEach(r => {
      const d = au_dn_(au_qday_(r[0])); if (d == null || d < s || d > e) return;
      const st = String(r[2]).trim().toLowerCase(), coach = au_coach_(r[3]) || '(unassigned)';
      if (st === 'lead masuk') { o.nLeads++; o.leads.push({ coach: coach, name: au_one_(r[5]) || 'Tanpa nama', score: au_one_(r[10]), day: au_qday_(r[0]), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d * 864e5).getUTCDay()] }); }
      else if (st === 'selesai kuis') { o.nDone++; o.done[coach] = (o.done[coach] || 0) + 1; }
    }); return o; };
  const a = wk(s1, e1), b = wk(s0, e0), by = {};
  a.leads.forEach(l => { (by[l.coach] = by[l.coach] || []).push(l); });
  const coaches = Object.keys(by).concat(Object.keys(a.done).filter(c => !by[c])).sort();
  const lines = ['<b>Quiz leads last week</b> (' + au_iso_(s1) + ' to ' + au_iso_(e1) + ')'];
  lines.push(a.nLeads + ' leads, ' + a.nDone + ' finished the quiz without leaving details. Week before: ' + b.nLeads + ' leads, ' + b.nDone + ' finished.');
  coaches.forEach(c => {
    const ls = by[c] || [];
    lines.push('\n<b>' + tgEsc_(c === '(unassigned)' ? 'UNASSIGNED (no coach)' : c) + '</b>: ' + ls.length + ' leads, ' + (a.done[c] || 0) + ' finished the quiz');
    ls.forEach(l => lines.push('• ' + tgEsc_(l.name) + ', score ' + tgEsc_(l.score) + ', ' + l.dow));
  });
  if (!coaches.length) lines.push('No quiz activity last week.');
  lines.push('\n' + au_speedLine_(s1, e1));
  au_chat_('digest', 'leads', 'Quiz leads last week', lines.join('\n'), false, '?go=chat:leads');
}

// Speed to lead for AJ's own leads that arrived between day numbers s and e, from the leadchase tab. Never throws.
// lastContact in people is a date only, so a contact on the arrival day counts as "same day", later ones in days.
function au_speedLine_(s, e) {
  try {
    const rows = au_tab_('leadchase').filter(x => { const d = au_dn_(String(x.arrived || '').slice(0, 10)); return d != null && d >= s && d <= e; });
    if (!rows.length) return 'Speed to lead: none of your own leads arrived last week.';
    const byId = {}; read_('people').forEach(p => { if (p.id) byId[String(p.id).trim()] = p; });
    let same = 0, not = 0; const days = [];
    rows.forEach(x => {
      const a = au_dn_(String(x.arrived).slice(0, 10)), p = byId[String(x.id || '').trim()], lc = p ? au_dn_(String(p.lastContact || '').slice(0, 10)) : null;
      if (lc == null || lc < a) { not++; return; }
      days.push(lc - a); if (lc === a) same++;
    });
    days.sort((x, y) => x - y);
    const med = days.length ? days[Math.floor((days.length - 1) / 2)] : null;
    return 'Speed to lead (your ' + rows.length + (rows.length === 1 ? ' lead' : ' leads') + '): ' + same + ' of ' + rows.length + ' contacted same day, ' + not + ' still not contacted' +
      (med == null ? '.' : '. Median time to contact: ' + (med === 0 ? 'same day.' : med + (med === 1 ? ' day.' : ' days.')));
  } catch (err) { return 'Speed to lead: could not read the leadchase tab (' + String((err && err.message) || err).slice(0, 100) + ').'; }
}

// ---------- 3. card statements ----------
// Card issuers: [sender address, name shown, optional subject word the mail must have]. Kept out of the public repo.
const AU_CARDS = [['kartukreditbca@bca.co.id', 'BCA'], ['creditcard.estatement@cimbniaga.co.id', 'CIMB Niaga'], ['uobicard@e-statement.id', 'UOB'], ['estatement@kartukredit.bri.co.id', 'BRI']];
function statementWatch() { au_run_('statementWatch', au_statementWatch_); }
function au_statementWatch_() {
  const banks = AU_CARDS;
  const from = banks.map(x => x[2] ? '(from:' + x[0] + ' subject:' + x[2] + ')' : 'from:' + x[0]);
  const q = 'newer_than:2d (' + from.concat(['subject:"Jatuh Tempo"', 'subject:"Billing Statement"', 'subject:"Lembar Tagihan"']).join(' OR ') + ')';
  const p = PropertiesService.getScriptProperties();
  let seen = []; try { seen = JSON.parse(p.getProperty('AU_STMT_SEEN') || '[]'); } catch (e) { seen = []; }
  const found = [], cutoff = Date.now() - 60 * 36e5; // runs can be about 25 hours apart, so look back 60 hours (seen stops doubles)
  GmailApp.search(q, 0, 30).forEach(t => t.getMessages().forEach(m => {
    const id = m.getId(); if (seen.indexOf(id) > -1 || m.getDate().getTime() < cutoff) return;
    const from = String(m.getFrom()).toLowerCase(), subj = m.getSubject() || '';
    const b = banks.filter(x => from.indexOf(x[0]) > -1)[0];
    found.push({ id: id, bank: b ? b[1] : (String(m.getFrom()).replace(/<.*>/, '').replace(/"/g, '').trim() || 'Unknown sender'), subj: subj, date: au_fmt_(m.getDate(), 'd MMM') });
  }));
  if (!found.length) return;
  au_chat_('statement', 'daily', 'Card statements', found.map(f => 'Card statements: ' + tgEsc_(f.bank) + ' — ' + tgEsc_(f.subj) + ' (' + f.date + ')').join('\n') + '\nScreenshot the summary page and send it to Claude. The PDF is password locked, so it was not opened.', false, '?go=chat:daily');
  found.forEach(f => seen.push(f.id));
  p.setProperty('AU_STMT_SEEN', JSON.stringify(seen.slice(-300)));
}

// ---------- 4. 10K PSV coach ----------
// Returns { psv, asof, src } for a month (yyyy-mm) or null.
function au_psv_(team, month) {
  let best = null;
  team.forEach(r => {
    if (r.type !== 'pv' || String(r.period).slice(0, 7) !== month || String(r.scope).toUpperCase().replace(/\s+/g, ' ').trim() !== AU_PSV_SCOPE) return;
    const a = (String(r.note || '').match(/asof:(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
    if (!best || a >= best.asof) best = { psv: au_num_(r.value), asof: a, src: 'pv' };
  });
  if (best) return best;
  team.forEach(r => { if (r.type === 'tov' && String(r.period).slice(0, 7) === month && String(r.scope).toLowerCase() === 'personal') best = { psv: au_num_(r.value), asof: '', src: 'tov' }; });
  return best;
}
function pscCoach() { au_run_('pscCoach', au_pscCoach_); }
function au_pscCoach_() {
  const today = au_today_(), month = today.slice(0, 7), y = +today.slice(0, 4), mo = +today.slice(5, 7), day = +today.slice(8, 10);
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const team = read_('teamdata');
  // On the 1st: store last month's result.
  if (day === 1) {
    const pm = mo === 1 ? (y - 1) + '-12' : y + '-' + String(mo - 1).padStart(2, '0'), pr = au_psv_(team, pm);
    if (pr) {
      const bs = sh_('briefs'); if (bs.getLastRow() < 1) bs.getRange(1, 1, 1, 3).setValues([['date', 'kind', 'text']]);
      const have = read_('briefs').some(r => Object.keys(r).map(k => r[k])[0] === today && Object.keys(r).map(k => r[k])[1] === '10k-month-result');
      if (!have) bs.getRange(bs.getLastRow() + 1, 1, 1, 3).setNumberFormat('@').setValues([[today, '10k-month-result', pm + ': ' + au_n_(pr.psv)]]);
    }
  }
  const cur = au_psv_(team, month);
  if (!cur) throw new Error('no PSV data for ' + month + ' in teamdata (pv for PT. ALVACY HANA UTAMA, or tov personal)');
  const GOAL = 10000, so = cur.psv, left = Math.max(0, GOAL - so), sets = Math.ceil(left / 1000), dl = dim - day + 1;
  const perDay = left / dl, pace = GOAL * day / dim, diff = so - pace;
  const status = diff > 250 ? 'AHEAD' : (diff < -250 ? 'BEHIND' : 'ON PACE');
  const age = cur.asof ? au_dn_(today) - au_dn_(cur.asof) : 0;
  const lines = [];
  lines.push('<b>10K PSV: ' + au_n_(so) + ' / 10,000</b>, ' + status + (status === 'ON PACE' ? '' : ' by ' + au_n_(Math.abs(diff))) + ', ' + dl + ' days left, as of ' + (cur.asof || 'unknown date (TOV personal)'));
  // pending list
  const lists = read_('lists').filter(l => l.status !== 'archived'), lm = read_('listmembers'), ppl = read_('people');
  const names = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const idn = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
  let list = lists.filter(l => { const n = String(l.name).toLowerCase(); return n.indexOf(names[mo - 1]) > -1 || n.indexOf(idn[mo - 1]) > -1; })[0];
  if (!list) list = lists.slice().sort((a, b) => String(b.created).localeCompare(String(a.created)))[0];
  let pend = [], pot = 0;
  if (list) {
    const byId = {}; ppl.forEach(p => { if (p.id) byId[p.id] = p; });
    lm.filter(m => m.lid === list.id && String(m.done) !== '1').forEach(m => {
      const pr = String(m.product || '').toUpperCase(), pts = (pr === 'TRME' || pr === 'DUO') ? 1000 : (pr === 'RESET' ? 500 : 0);
      const p = byId[m.pid] || { id: m.pid, name: m.pid };
      pot += pts; pend.push({ p: p, pts: pts, prod: m.product });
    });
  }
  lines.push('Need ' + au_n_(left) + ' PSV = ' + sets + ' sets (1,000 each), about ' + au_n_(perDay) + ' PSV a day. Pace line today: ' + au_n_(pace) + '.' +
    (list ? ' Pending in "' + tgEsc_(list.name) + '": ' + pend.length + ' people, worth up to ' + au_n_(pot) + ' PSV.' : ' No active list found.'));
  const ln = s => { const d = au_dn_(s); return d == null ? 1e9 : d; };
  const td = au_dn_(today);
  pend.sort((a, b) => ((b.p.hot === 'true') - (a.p.hot === 'true')) || (ln(a.p.nextDate) - ln(b.p.nextDate)) || ((a.p.lastContact ? au_dn_(a.p.lastContact) : -1e9) - (b.p.lastContact ? au_dn_(b.p.lastContact) : -1e9)));
  pend.slice(0, 3).forEach((x, i) => {
    const p = x.p, bits = [];
    if (p.hot === 'true') bits.push('hot');
    if (p.nextDate) bits.push('next ' + p.nextDate);
    if (p.lastContact && au_dn_(p.lastContact) != null) bits.push('last talked ' + (td - au_dn_(p.lastContact)) + ' days ago'); else bits.push('no contact logged');
    if (x.prod) bits.push(x.prod);
    lines.push((i + 1) + '. ' + tgEsc_(String(p.name || '').trim()) + ' (' + bits.join(', ') + ')' + (p.nextAction ? ' - ' + tgEsc_(p.nextAction) : ''));
  });
  if (age >= 2) lines.push('Team data is ' + age + ' days old — upload today\'s Genealogy PDF in HQ');
  au_chat_('psv', 'daily', 'PSV coach', lines.join('\n'), false, '?go=chat:daily');
}

// ---------- 5. journal draft ----------
function journalDraft() { au_run_('journalDraft', au_journalDraft_); }
function au_journalDraft_() {
  const today = au_today_(), yest = au_iso_(au_dn_(today) - 1);
  const js = sh_('journaldraft'), H = ['date', 'status', 'draft', 'final', 'updated'];
  if (js.getLastRow() < 1) js.getRange(1, 1, 1, H.length).setValues([H]);
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const v = js.getDataRange().getValues(), hd = v[0].map(String), ci = k => hd.indexOf(k);
    if (ci('date') < 0 || ci('status') < 0 || ci('draft') < 0) throw new Error('journaldraft tab has no date/status/draft header');
    const stamp = au_fmt_(new Date(), 'yyyy-MM-dd HH:mm');
    // yesterday still a draft: mark unconfirmed
    for (let i = 1; i < v.length; i++) if (au_dayOf_(v[i][ci('date')]) === yest && String(v[i][ci('status')]).trim() === 'draft') {
      au_setCell_(js, i + 1, ci('status') + 1, 'unconfirmed'); if (ci('updated') > -1) au_setCell_(js, i + 1, ci('updated') + 1, stamp);
    }
    if (v.slice(1).some(r => au_dayOf_(r[ci('date')]) === today)) return;
    const ppl = read_('people'), byId = {}; ppl.forEach(p => { if (p.id) byId[p.id] = p; });
    const nm = id => { const p = byId[id]; return String((p && p.name) || id || '').trim(); };
    const met = CalendarApp.getDefaultCalendar().getEventsForDay(new Date()).filter(e => !e.isAllDayEvent()).map(e => au_fmt_(e.getStartTime(), 'HH:mm') + ' ' + e.getTitle());
    const meet = read_('teamdata').filter(r => r.type === 'mtg' && String(r.period).slice(0, 10) === today).map(r => {
      let n = 0; try { n = JSON.parse(r.note).length; } catch (e) {} return String(r.scope).toUpperCase() + ' (' + n + ' attended)'; });
    const clos = read_('purchases').filter(r => String(r.date).slice(0, 10) === today).map(r => nm(r.pid) + (r.product ? ' (' + r.product + ')' : ''));
    const cont = ppl.filter(p => p.name && p.lastContact === today).map(p => String(p.name).trim());
    const fresh = ppl.filter(p => p.name && /quiz lead/i.test(p.tags || '') && (p.added === today || String(p.notes || '').indexOf('Cek Sinyal Badan ' + today) === 0)).map(p => String(p.name).trim());
    const parts = [];
    if (met.length) parts.push('Met: ' + met.join(', '));
    if (meet.length) parts.push('Meetings: ' + meet.join(', '));
    if (clos.length) parts.push('Closings: ' + clos.join(', '));
    if (cont.length) parts.push('Contacted: ' + cont.join(', '));
    if (fresh.length) parts.push('New leads: ' + fresh.join(', '));
    const draft = parts.length ? parts.join(' · ') : 'No logged activity today.';
    const row = hd.map(k => k === 'date' ? today : k === 'status' ? 'draft' : k === 'draft' ? draft : k === 'updated' ? stamp : '');
    js.getRange(js.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  } finally { lock.releaseLock(); }
  au_chat_('journal', 'daily', 'Journal ready', 'Your journal draft is ready in HQ\n' + AU_URL, false, '?go=chat:daily');
}

// ---------- 6. inbox to Brain ----------
function inboxToBrain() { au_run_('inboxToBrain', au_inboxToBrain_); }
function au_inboxToBrain_() {
  const is = sh_('inbox'), v = is.getLastRow() < 2 ? [[]] : is.getDataRange().getValues(), H = v[0].map(String);
  const cs = H.indexOf('status'), ct = ['text', 'note', 't'].map(k => H.indexOf(k)).filter(i => i > -1)[0], cd = ['date', 'created', 'time', 'ts', 'added'].map(k => H.indexOf(k)).filter(i => i > -1)[0];
  if (v.length < 2) return;
  if (cs < 0 || ct == null) throw new Error('inbox tab needs a status column and a text (or note) column');
  const todo = []; for (let i = 1; i < v.length; i++) if (String(v[i][cs]).trim().toLowerCase() === 'new' && String(v[i][ct]).trim()) todo.push(i);
  if (!todo.length) return;
  if (!au_token_()) { au_chat_('inbox', 'system', 'Inbox sync is stuck', 'Inbox sync is waiting for a GitHub token. Open script.google.com, your HQ project, Project Settings, Script Properties, and add GITHUB_TOKEN.', true, '?go=chat:system'); return; }
  const now = au_fmt_(new Date(), 'yyyy-MM-dd HH:mm');
  const add = todo.map(i => { const raw = cd != null ? v[i][cd] : ''; const stamp = raw instanceof Date ? au_fmt_(raw, 'yyyy-MM-dd HH:mm') : (String(raw).trim() || now); return '- ' + stamp.slice(0, 16) + ' ' + au_one_(v[i][ct]); }).join('\n');
  const url = 'https://api.github.com/repos/ajthereal/Brain/contents/inbox/inbox.md';
  const g = au_gh_(url); let sha = null, body = '';
  if (g.getResponseCode() === 200) { const j = JSON.parse(g.getContentText()); sha = j.sha; body = Utilities.newBlob(Utilities.base64Decode(String(j.content).replace(/\n/g, ''))).getDataAsString(); }
  else if (g.getResponseCode() !== 404) throw new Error('GitHub read failed (HTTP ' + g.getResponseCode() + '): check the GITHUB_TOKEN');
  const content = (body && body.slice(-1) !== '\n' ? body + '\n' : body) + add + '\n';
  const payload = { message: '[bot] inbox: ' + todo.length + ' notes from HQ', content: Utilities.base64Encode(content, Utilities.Charset.UTF_8) };
  if (sha) payload.sha = sha;
  const put = au_gh_(url, { method: 'put', contentType: 'application/json', payload: JSON.stringify(payload) });
  if (put.getResponseCode() !== 200 && put.getResponseCode() !== 201) throw new Error('GitHub write failed (HTTP ' + put.getResponseCode() + '). Notes stay "new" and will be retried.');
  todo.forEach(i => au_setCell_(is, i + 1, cs + 1, 'done'));
  au_chat_('inbox', 'daily', 'Inbox', todo.length + (todo.length === 1 ? ' inbox note' : ' inbox notes') + ' saved to your Brain.', false, '?go=chat:daily');
}

// ---------- 7. Brain backup ----------
function brainBackup() { au_run_('brainBackup', au_brainBackup_); }
function au_brainBackup_() {
  if (!au_token_()) { au_chat_('backup', 'system', 'Brain backup is stuck', 'Brain backup is waiting for a GitHub token. Open script.google.com, your HQ project, Project Settings, Script Properties, and add GITHUB_TOKEN.', true, '?go=chat:system'); return; }
  const it = DriveApp.getFoldersByName('Brain backups'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('Brain backups');
  const today = au_today_(), ok = [], bad = [];
  ['Brain', 'brain-private', 'ST-Kit'].forEach(repo => {
    try {
      const r = au_gh_('https://api.github.com/repos/ajthereal/' + repo + '/zipball');
      if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
      folder.createFile(r.getBlob().setName(repo + '-' + today + '.zip'));
      const re = new RegExp('^' + repo.replace(/[-]/g, '\\-') + '-\\d{4}-\\d{2}-\\d{2}\\.zip$'), files = [], fi = folder.getFiles();
      while (fi.hasNext()) { const f = fi.next(); if (re.test(f.getName())) files.push(f); }
      files.sort((a, b) => a.getName() < b.getName() ? 1 : -1).slice(8).forEach(f => f.setTrashed(true));
      ok.push(repo);
    } catch (e) { bad.push(repo + ' (' + ((e && e.message) || e) + ')'); }
  });
  au_chat_('backup', 'system', bad.length ? 'Brain backup failed' : 'Brain backup', 'Brain backup ' + today + ': ' + (ok.length ? 'saved ' + ok.join(', ') : 'nothing saved') + (bad.length ? '. Failed: ' + tgEsc_(bad.join('; ')) : '.'), bad.length > 0, '?go=chat:system');
}

// ---------- 8. devotion ----------
const AU_PSALM_START = '2026-10-23';
const AU_REFLECT = [
  'What in this psalm feels honest to you today?', 'Where do you need rest more than a plan?', 'What are you carrying that you could hand over tonight?',
  'Which word or phrase here wants to stay with you?', 'What is one thing you are thankful for that you almost overlooked?', 'Where did you notice God\'s help this week?',
  'What are you afraid of right now, said plainly?', 'Who in your life needs your kindness today?', 'What would trusting look like in one small step?',
  'What is quietly good in your life at this moment?', 'Where are you rushing, and what would slowing down change?', 'What do you want to ask for, without dressing it up?',
  'What does this psalm say about who God is?', 'What do you need to forgive or let go of?', 'Where do you feel strong, and where do you feel thin?',
  'What would it look like to be gentle with yourself today?', 'What is one promise you can lean on right now?', 'Which part of your day was a gift?',
  'What are you waiting for, and how are you waiting?', 'Who has been faithful to you lately?', 'What would you say to God if nobody was listening?',
  'What small habit keeps you close to what matters?', 'Where do you need courage tomorrow?', 'What noise could you turn down this evening?',
  'What have you been holding too tightly?', 'How did you see grace today, even in something ordinary?', 'What are you grateful your family does for you?',
  'Where can you be more present with the people at home?', 'What does enough look like for you today?', 'What is one honest thing you can pray about right now?'];
const AU_PRAYER = [
  'Thank God for one specific thing from today.', 'Pray for your wife and your kids by name.', 'Ask for peace about one thing you cannot control.',
  'Pray for someone who is hurting right now.', 'Ask for wisdom in one decision this week.', 'Thank God for your health and your body.',
  'Pray for your church and the people who serve there.', 'Ask for patience with the people closest to you.', 'Pray for a friend who feels far away.',
  'Ask for a grateful heart tomorrow morning.', 'Pray for your team, that each person is seen and encouraged.', 'Ask for rest tonight, body and mind.',
  'Pray for someone you find hard to love.', 'Thank God for a mistake you learned from.', 'Ask for courage to be honest where it counts.',
  'Pray for your mother-in-law and your family on both sides.', 'Ask God to keep your motives clean in your work.', 'Pray for those who have no one to talk to tonight.',
  'Thank God for ordinary food and a safe home.', 'Ask for a quiet moment tomorrow, and notice it.', 'Pray for your sister and your friends in Singapore.',
  'Ask for help to let go of a worry.', 'Pray for leaders who carry heavy decisions.', 'Thank God for music and what it does for you.',
  'Ask for steadiness when the day gets loud.', 'Pray for your kids\' hearts as they grow.', 'Ask for the humility to listen first.',
  'Pray for anyone you owe an apology.', 'Thank God for a person who believed in you.', 'Ask for a calm, clear mind to end the day.'];
// Plan: Psalm 1..118, then Psalm 119 as 22 stanzas of 8 verses, then 120..150 (171 days), then it restarts.
function au_psalmPlan_() {
  const out = [];
  for (let p = 1; p <= 150; p++) {
    if (p === 119) { for (let s = 0; s < 22; s++) out.push({ psalm: 119, from: s * 8 + 1, to: s * 8 + 8, label: 'Psalm 119:' + (s * 8 + 1) + '-' + (s * 8 + 8), q: 'Psalm+119:' + (s * 8 + 1) + '-' + (s * 8 + 8) }); }
    else out.push({ psalm: p, label: 'Psalm ' + p, q: 'Psalm+' + p });
  }
  return out;
}
function au_devotionFor_(iso) {
  const plan = au_psalmPlan_(), n = au_dn_(iso) - au_dn_(AU_PSALM_START) + 1;
  const idx = ((n - 1) % plan.length + plan.length) % plan.length;
  return { day: n, entry: plan[idx], reflect: AU_REFLECT[(n - 1 + AU_REFLECT.length * 100) % AU_REFLECT.length], prayer: AU_PRAYER[(n - 1 + 11 + AU_PRAYER.length * 100) % AU_PRAYER.length] };
}
function devotion() { au_run_('devotion', au_devotion_); }
function au_devotion_() {
  const d = au_devotionFor_(au_today_());
  const url = 'https://www.biblegateway.com/passage/?search=' + d.entry.q + '&version=WEB';
  au_chat_('devotion', 'daily', 'Devotion', '<b>Day ' + d.day + ', ' + d.entry.label + '</b>\n<a href="' + url + '">Read it in the World English Bible</a>\n\nReflect: ' + tgEsc_(d.reflect) + '\nPray: ' + tgEsc_(d.prayer), false, '?go=chat:daily');
}

// ---------- 9. Instagram nudge ----------
const AU_STORY = {
  1: ['Poll or quiz sticker on a fat-loss myth', 'Pick one myth people believe (for example "skipping dinner burns fat") and put it in a poll or quiz sticker. Give the real answer in the next slide.'],
  2: ['What you are eating today, with one tip', 'Show one meal you are eating today and add one simple tip about it, such as protein first or the portion of rice.'],
  3: ['Behind the scenes', 'Show a bit of your real week: RCP, a Prysm scan, the team, or travel. No script, just what is happening.'],
  4: ['One-line science fact with a "did you know?" sticker', 'One short fact about body composition, written in a single line, with the "did you know?" sticker on top.'],
  5: ['A client or team win', 'Share a win from a client or a team member, only with their permission. Talk about the person and the effort, no product before and after claims.'],
  6: ['A family, tennis or faith moment', 'Share a real moment from family time, tennis, or something from church. It keeps the account human.'],
  7: ['Question box: ask me anything about fat loss', 'Open the question box with "ask me anything about fat loss". Answer the best ones in the days after.']
};
const AU_REEL_STRUCT = { 1: 'Revelation', 3: 'Mirror', 5: 'Invitation' };
const AU_REEL_TOPICS = ['Nasi putih at lunch', 'Gorengan at 4pm', 'Kopi susu every morning', 'Teh manis with every meal', 'Late-night makan', 'Office life and sitting all day', 'Bubur ayam breakfast', 'Mie instan when you are tired',
  'Martabak on weekends', 'Es teh in the heat', 'Arisan and family gatherings', 'Skipping breakfast', 'Ojol and no walking', 'Traffic and stress eating', 'Nasi padang with the whole plate', 'Snacks in the meeting room',
  'Buka puasa and Lebaran food', 'Weekend brunch', 'Sleeping late and scrolling', 'Gado-gado and "healthy" food that is not', 'Sate and the rice that comes with it', 'Boba and sweet drinks', 'Eating while working',
  'Mall food courts', 'Bakso at night', 'Pindang and sambal and a second plate', 'Gym but no change', 'Weighing yourself every day', 'Diet starts on Monday', 'Eating out with the family', 'Roti bakar and sweet milk'];
function au_instagram_(iso) {
  const dn = au_dn_(iso), wd = ((dn + 3) % 7) + 1, wk = Math.floor((dn + 3) / 7), story = AU_STORY[wd];
  const res = { weekday: wd, story: story, reel: null };
  if (AU_REEL_STRUCT[wd]) { const k = (wd - 1) / 2; res.reel = { structure: AU_REEL_STRUCT[wd], topic: AU_REEL_TOPICS[(wk * 3 + k) % AU_REEL_TOPICS.length] }; }
  return res;
}
function instagramNudge() { au_run_('instagramNudge', au_instagram_send_); }
function au_instagram_send_() {
  const n = au_instagram_(au_today_());
  const lines = ['<b>Your Instagram nudge: Story' + (n.reel ? ' and Reel' : '') + '</b>', 'Story: ' + tgEsc_(n.story[0]), tgEsc_(n.story[1])];
  if (n.reel) lines.push('\nReel: ' + n.reel.structure + ' structure, topic "' + tgEsc_(n.reel.topic) + '"');
  lines.push('\nBranding: #transformwithST first, the product only as secondary text.');
  au_chat_('instagram', 'daily', 'Instagram', lines.join('\n'), false, '?go=chat:daily');
}

// ---------- 10. morning extra ----------
// Returns a line for the Sunday team digest, or "" when the team data is fresh. Never throws.
function teamDataAgeLine_() {
  try {
    let newest = '';
    read_('teamdata').forEach(r => {
      if (r.type === 'snap') { const d = String(r.period || '').slice(0, 10); if (au_dn_(d) != null && d > newest) newest = d; }
      else if (r.type === 'pv') { const a = (String(r.note || '').match(/asof:(\d{4}-\d{2}-\d{2})/) || [])[1]; if (a && a > newest) newest = a; }
    });
    if (!newest) return '';
    const age = au_dn_(au_today_()) - au_dn_(newest);
    return age >= 1 ? 'Team data is ' + age + (age === 1 ? ' day' : ' days') + ' old — upload the Genealogy PDF in HQ' : '';
  } catch (e) { return ''; }
}

// ---------- 11. team nudge ----------
// Same rules as the Monitoring nudges in HQ (monNudges in index.html), read from teamdata. Sends ONE message, only when something needs AJ.
// Checkpoints of the team habit: 3,000 before the 12th, 10K for each leader every month.
// To avoid nagging, each rule only speaks on certain days: 3,000 reminder days 8-11, missed on the 12th and 15th,
// behind-pace-to-goal on the 20th and 25th, org TOV on the 10th, 15th, 20th and 25th, a focused BR behind pace and stale data every day.
function teamNudge() { au_run_('teamNudge', au_teamNudge_); }
function au_teamNudge_() {
  const today = au_today_(), month = today.slice(0, 7), dd = +today.slice(8, 10);
  const dim = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).getUTCDate();
  const team = read_('teamdata'), frac = dd / dim, left = Math.max(1, dim - dd);
  const jp = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const title = k => k.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
  const leadBy = {}, goals = {}, tnames = {};
  let orgGoal = 0, sel = [], newest = '', rootKey = '';
  team.forEach(r => {
    if (r.type === 'pv') { const p = String(r.period || '').slice(0, 7); if (p > newest) newest = p; }
    else if (r.type === 'lead') { const j = jp(r.note) || {}; if (j.key) { const k = String(j.key).toUpperCase(); leadBy[k] = { n: r.scope, pan: !!j.pan, i: Object.keys(leadBy).length }; if (r.scope === 'AJ') rootKey = k; } }
  });
  if (!newest) throw new Error('no pv rows in teamdata, so there is nothing to check yet');
  const live = newest === month, pvRows = {};
  let asof = '', org = null;
  team.forEach(r => {
    const per = String(r.period || '').slice(0, 7);
    if (r.type === 'pv' && per === newest) {
      const k = String(r.scope).toUpperCase(), a = (String(r.note || '').match(/asof:(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
      if (!pvRows[k] || a >= pvRows[k].a) pvRows[k] = { a: a, v: au_num_(r.value) };
      if (a > asof) asof = a;
    }
    else if (r.type === 'mon' && r.scope === 'tree') {
      const t = jp(r.note) || {}; orgGoal = (t.orgGoal || 0) * 1000;
      const walk = ns => (ns || []).forEach(n => { if (n.key) { const k = String(n.key).toUpperCase(); if (n.goal) goals[k] = n.goal * 1000; if (n.name && !tnames[k]) tnames[k] = n.name; } walk(n.children); });
      (t.sections || []).forEach(sc => walk(sc.nodes));
    }
    else if (r.type === 'tov' && per === month && r.scope === 'org') org = au_num_(r.value);
    else if (r.type === 'focus' && per === month) { const a = jp(r.note); if (Array.isArray(a)) sel = a.map(String); }
  });
  if (!asof) throw new Error('no as-of dates on the pv rows for ' + newest + ' in teamdata');
  const age = au_dn_(today) - au_dn_(asof), lines = [], seen = {}, used = {};
  const st = (v, goal) => v >= goal ? 'reached' : (v >= goal * frac ? 'track' : (v >= goal * frac * 0.6 ? 'behind' : 'urgent'));
  const behind = s => s === 'behind' || s === 'urgent';
  // every BR in the newest file whose own latest as-of is within 4 days of the newest, root company key left out
  const ppl = live ? Object.keys(pvRows).filter(k => k !== rootKey && !/^PT\.?\s+ALVACY/.test(k) && au_dn_(asof) - au_dn_(pvRows[k].a) <= 4).map(k => {
    const L = leadBy[k]; let n = L ? L.n : (tnames[k] || title(k));
    if (used[n]) n = n + ' (' + title(k) + ')'; used[n] = 1;
    const v = pvRows[k].v, goal = goals[k] || 3000;
    return { n: n, pan: L ? L.pan : false, v: v, goal: goal, pace: goal * frac, st: st(v, goal) };
  }).filter(p => !p.pan).sort((a, b) => a.v - b.v) : [];
  const add = (n, txt) => { if (n) { if (seen[n]) return; seen[n] = 1; } lines.push(txt); };
  const nm = n => tgEsc_(n);
  if (dd >= 5) ppl.filter(p => sel.indexOf(p.n) > -1 && behind(p.st)).forEach(p =>
    add(p.n, nm(p.n) + ' (watching) is at ' + au_n_(p.v) + ' of ' + au_n_(p.goal) + ', pace line ' + au_n_(p.pace) + '. Call today.'));
  if (dd >= 12) { if (dd === 12 || dd === 15) ppl.filter(p => p.v < 3000).forEach(p => add(p.n, nm(p.n) + ' missed 3,000 before the 12th (' + au_n_(p.v) + '). Call and plan the catch-up.')); }
  else if (dd >= 8) ppl.filter(p => p.v < 3000).forEach(p => { const D = 12 - dd; add(p.n, nm(p.n) + ' is at ' + au_n_(p.v) + ' of 3,000, 12th is in ' + D + (D === 1 ? ' day' : ' days') + '. Call today.'); });
  if (dd === 20 || dd === 25) ppl.filter(p => behind(p.st)).forEach(p =>
    add(p.n, nm(p.n) + ' is at ' + au_n_(p.v) + ' of ' + au_n_(p.goal) + ', pace line ' + au_n_(p.pace) + ', ' + (dim - dd + 1) + ' days left. Call today.'));
  if (live && org != null && orgGoal && dd >= 5 && [10, 15, 20, 25].indexOf(dd) > -1 && org < orgGoal * frac * 0.9)
    lines.push('Org TOV is at ' + Math.round(org / (orgGoal * frac) * 100) + '% of pace (' + au_n_(org) + ' of ' + au_n_(orgGoal) + '). Needs ' + au_n_((orgGoal - org) / left) + ' a day.');
  if (age >= 2) lines.push('Team data is ' + age + ' days old. Upload the Genealogy PDF in HQ.');
  if (!lines.length) return;
  // live push only for stale team data, everything else lands quietly in HQ Chat as one message (at most 8 lines, so it is never cut mid-name)
  const plain = x => String(x).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const stale = lines.filter(l => /^Team data is \d+ days old/.test(plain(l))), rest = lines.filter(l => stale.indexOf(l) < 0);
  const cap = rest.slice(0, 8);
  if (rest.length) au_chat_('teamnudge', 'monitoring', 'Monitoring', cap.join('\n') + (rest.length > cap.length ? '\nand ' + (rest.length - cap.length) + ' more in Monitoring' : ''), false, '?go=monitoring');
  stale.forEach(l => au_chat_('teamnudge', 'monitoring', 'Monitoring', plain(l), true, '?go=monitoring'));
}

// ---------- 12. team digest (Sunday) ----------
// Org, personal and each leg this month vs the same day last month and vs the +10% target, meetings, BR chase, and who needs AJ.
// Every section is optional: when its data is missing it says so in one line and the rest still goes out.
const AU_GROWTH = 0.1;
function teamDigest() { au_run_('teamDigest', au_teamDigest_); }
function au_teamDigest_() {
  const today = au_today_(), month = today.slice(0, 7), y = +today.slice(0, 4), mo = +today.slice(5, 7), td = au_dn_(today);
  const pm = mo === 1 ? (y - 1) + '-12' : y + '-' + String(mo - 1).padStart(2, '0');
  const dim = new Date(Date.UTC(y, mo, 0)).getUTCDate(), dimPrev = new Date(Date.UTC(y, mo - 1, 0)).getUTCDate();
  const team = read_('teamdata'), E = tgEsc_, n = au_n_;
  const jp = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const per = r => String(r.period || '').slice(0, 10);
  const vol = [], meet = [], br = [], needs = [];
  const pc = x => Math.round(x * 100) + '%';

  // --- volumes ---
  const cur = {}, prev = {}; let asof = '';
  team.forEach(r => {
    if (r.type !== 'tov') return; const p = per(r).slice(0, 7), k = String(r.scope || '').trim(); if (!k) return;
    if (p === month) { cur[k] = au_num_(r.value); if (k === 'org') asof = (String(r.note || '').match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || asof; }
    else if (p === pm) prev[k] = au_num_(r.value);
  });
  const ad = asof.slice(0, 7) === month ? +asof.slice(8, 10) : +today.slice(8, 10), frac = ad / dim;
  let orgHead = 'no org volume for ' + month + ' yet';
  if (cur.org == null) vol.push('Volume: no org TOV for ' + month + ' in teamdata yet.');
  else {
    const baseDay = pm + '-' + String(Math.min(ad, dimPrev)).padStart(2, '0');
    let base = null, baseLab = '';
    // a) snapshots of last month on or before the same day
    const sd = {}; team.forEach(r => { if (r.type === 'snap') { const d = per(r); if (d.slice(0, 7) === pm && d <= baseDay) sd[d] = 1; } });
    const D = Object.keys(sd).sort().pop();
    if (D) {
      const b = {}; let root = null, legs = 0;
      team.forEach(r => {
        if (r.type !== 'snap' || per(r) !== D) return; const j = jp(r.note) || {};
        if (j.lvl === 0) root = au_num_(r.value); else if (j.lvl === 1) { const l = au_num_(j.ltsv); b['leg:' + String(r.scope).trim()] = l; legs += l; }
      });
      if (root != null) { b.personal = root; b.org = root + legs; base = b; baseLab = 'vs ' + D; }
    }
    // b) older daily history
    if (!base) {
      const th = au_tab_('teamhist'), hd = th.filter(r => String(r.name).trim().toUpperCase() === 'ORG TOV' && String(r.date).slice(0, 7) === pm && String(r.date).slice(0, 10) <= baseDay).map(r => String(r.date).slice(0, 10)).sort().pop();
      if (hd) {
        const b = {}, up = {}; Object.keys(cur).forEach(k => { if (k.indexOf('leg:') === 0) up[k.slice(4).toUpperCase()] = k; });
        th.forEach(r => { if (String(r.date).slice(0, 10) !== hd) return; const nm = String(r.name).trim().toUpperCase();
          if (nm === 'ORG TOV') b.org = au_num_(r.gsv); else if (up[nm]) b[up[nm]] = au_num_(r.ltsv); });
        base = b; baseLab = 'vs ' + hd;
      }
    }
    // c) last month's final
    if (!base && prev.org != null) { base = prev; baseLab = "vs last month's final"; }
    if (!base) vol.push('No numbers for last month, so no month-on-month comparison.');
    else vol.push('Compared ' + baseLab + (baseLab.indexOf('final') < 0 ? ' (same day last month)' : '') + ', target is last month +' + Math.round(AU_GROWTH * 100) + '%, data as of day ' + ad + '.');
    const legKeys = Object.keys(cur).filter(k => k.indexOf('leg:') === 0).sort((a, b) => cur[b] - cur[a]);
    const row = k => {
      const c = cur[k] || 0, nm = k === 'org' ? 'Org' : k === 'personal' ? 'Personal' : k.slice(4), bits = [n(c)];
      if (base && base[k] > 0) { const g = c / base[k] - 1; bits.push((g >= 0 ? '+' : '') + Math.round(g * 100) + '% ' + (baseLab.indexOf('final') < 0 ? 'vs last month' : "of last month's final")); }
      let p = null;
      if (prev[k] > 0) { const pace = prev[k] * (1 + AU_GROWTH) * frac; p = c / pace; bits.push((c >= pace ? 'ahead of' : 'behind') + ' target pace by ' + n(Math.abs(c - pace)) + ' (' + pc(p) + ')'); }
      else bits.push('no target (nothing last month)');
      if (k === 'org' && p != null) orgHead = n(c) + ' (' + (p >= 1 ? 'ahead ' : 'behind ') + Math.abs(Math.round((p - 1) * 100)) + '%)';
      else if (k === 'org') orgHead = n(c) + ' (no target)';
      if (k.indexOf('leg:') === 0 && p != null && p < 1) needs.push({ p: p, t: E(nm) + ' leg at ' + pc(p) + ' of target pace, behind by ' + n(prev[k] * (1 + AU_GROWTH) * frac - c) });
      return E(nm) + ': ' + bits.join(', ');
    };
    vol.push(row('org')); if (cur.personal != null) vol.push(row('personal'));
    legKeys.slice(0, 6).forEach(k => vol.push(row(k)));
    if (legKeys.length > 6) vol.push('and ' + (legKeys.length - 6) + ' more legs in HQ, Monitoring');
    if (!legKeys.length) vol.push('No leg rows (tov leg:<name>) for ' + month + '.');
  }

  // --- meetings ---
  const mtg = team.filter(r => r.type === 'mtg' && au_dn_(per(r)) != null);
  if (!mtg.length) meet.push('Meetings: no attendance logged in teamdata yet.');
  else {
    let bad = 0;
    const list = mtg.map(r => { const a = jp(r.note); if (!Array.isArray(a)) bad++; const names = Array.isArray(a) ? a.map(x => String(x).trim()).filter(String) : [];
      return { d: au_dn_(per(r)), day: per(r), sc: String(r.scope || '').trim().toLowerCase(), cnt: String(r.value || '').trim() !== '' ? au_num_(r.value) : names.length, names: names }; });
    const agg = (s, e) => { const o = {}; list.forEach(m => { if (m.d < s || m.d > e) return; const x = o[m.sc] = o[m.sc] || { a: 0, m: 0 }; x.a += m.cnt; x.m++; }); return o; };
    const a = agg(td - 6, td), b = agg(td - 13, td - 7), scs = Object.keys(a).concat(Object.keys(b).filter(k => !a[k])).sort();
    if (!scs.length) meet.push('Meetings: none logged in the last 14 days.');
    else meet.push('Meetings, last 7 days vs the 7 before: ' + scs.map(k => { const x = a[k] || { a: 0, m: 0 }, z = b[k] || { a: 0, m: 0 };
      return k.toUpperCase() + ' ' + n(x.a) + ' in ' + x.m + ' (was ' + n(z.a) + ' in ' + z.m + ')'; }).join(', ') + '.');
    const rcp = list.filter(m => m.sc === 'rcp').sort((p, q) => p.d - q.d);
    if (rcp.length < 6) meet.push('RCP dropouts: needs more than 5 RCP meetings logged (' + rcp.length + ' so far).');
    else {
      const last5 = rcp.slice(-5), seen = {}, gone = {};
      last5.forEach(m => m.names.forEach(x => { seen[x.toUpperCase()] = 1; }));
      rcp.slice(0, -5).filter(m => m.day.slice(0, 7) === month || m.day.slice(0, 7) === pm).forEach(m => m.names.forEach(x => { if (!seen[x.toUpperCase()]) gone[x.toUpperCase()] = gone[x.toUpperCase()] || x; }));
      const g = Object.keys(gone).map(k => gone[k]);
      meet.push(g.length ? 'Missing from the last 5 RCP (came earlier): ' + g.slice(0, 8).map(E).join(', ') + (g.length > 8 ? ' and ' + (g.length - 8) + ' more' : '') : 'Nobody dropped out of RCP in the last 5 meetings.');
    }
    if (bad) meet.push(bad + ' meeting row' + (bad === 1 ? '' : 's') + ' had no readable name list, skipped for dropouts.');
  }

  // --- BR chase ---
  const trees = team.filter(r => ((r.type === 'mon' && r.scope === 'tree') || r.type === 'tree') && per(r).slice(0, 7) === month);
  if (!trees.length) br.push('BR chase: no goals tree for ' + month + ' in teamdata.');
  else {
    const t = jp(trees[trees.length - 1].note);
    if (!t || !Array.isArray(t.sections)) br.push('BR chase skipped: the goals tree for ' + month + ' could not be read (no sections).');
    else {
      const pv = {}; team.forEach(r => { if (r.type !== 'pv' || per(r).slice(0, 7) !== month) return; const k = String(r.scope).toUpperCase(), a = (String(r.note || '').match(/asof:(\d{4}-\d{2}-\d{2})/) || [])[1] || '';
        if (!pv[k] || a >= pv[k].a) pv[k] = { a: a, v: au_num_(r.value) }; });
      const ch = [];
      const walk = ns => (ns || []).forEach(x => { if (x && /\bQBR\b|chasing\s*br/i.test(String(x.label || ''))) ch.push(x); if (x) walk(x.children); });
      t.sections.forEach(sc => walk(sc && sc.nodes));
      if (!ch.length) br.push('BR chase: nobody is labelled QBR or Chasing BR this month.');
      else {
        br.push('BR chase (' + ch.length + '):');
        ch.forEach((x, i) => {
          const goal = au_num_(x.goal) * 1000, g = x.key && pv[String(x.key).toUpperCase()] ? pv[String(x.key).toUpperCase()].v : null, nm = String(x.name || x.key || '?').trim();
          if (i < 5) br.push('• ' + E(nm) + ' (' + E(String(x.label).trim()) + ')' + (g != null ? ' ' + n(g) : ', no GSV yet') + (goal ? ' of ' + n(goal) : ', no goal set'));
          if (goal && g != null && g < goal) { const p = g / (goal * frac); if (p < 1) needs.push({ p: p, t: E(nm) + ' chasing BR at ' + n(g) + ' of ' + n(goal) + ', ' + pc(p) + ' of pace' }); }
        });
        if (ch.length > 5) br.push('• and ' + (ch.length - 5) + ' more in HQ, Monitoring');
      }
    }
  }

  // --- put it together ---
  needs.sort((a, b) => a.p - b.p);
  const lines = ['Team: org ' + orgHead + ', ' + needs.length + ' need you'];
  const ageL = teamDataAgeLine_(), ag = +((ageL.match(/is (\d+) day/) || [])[1] || 0);
  if (ag > 2) lines.push(ageL);
  lines.push.apply(lines, vol); lines.push(''); lines.push.apply(lines, meet); lines.push(''); lines.push.apply(lines, br); lines.push('');
  lines.push('Needs you this week:' + (needs.length ? '' : ' nobody is behind pace.'));
  needs.slice(0, 3).forEach((x, i) => lines.push((i + 1) + '. ' + x.t));
  au_chat_('teamdigest', 'monitoring', 'Team digest', lines.join('\n'), false, '?go=monitoring');
}
