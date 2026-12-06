// HQ automations: free, rule-based jobs that replace the paid AI routines. No AI is called anywhere in this file.
// Add this as a third file ("automations") in the same Apps Script project as apps-script.gs and telegram.gs.
// It reuses ss_(), sh_(), read_(), tgSend_() and tgEsc_() from those files, so telegramSetup must already have worked.
//
// SETUP (iPhone or iPad, Safari, script.google.com):
// 1. Open your HQ Apps Script project. Tap the + next to Files, choose Script, name it "automations".
// 2. Paste this whole file into it and save.
// 3. Left menu, Project Settings, Script Properties, Add script property:
//      GITHUB_TOKEN = a GitHub token that can read and write the repos ajthereal/Brain, ajthereal/brain-private
//      and ajthereal/ST-Kit (a fine-grained token with Contents: read and write). Needed only for jobs 6 and 7.
//    Without it the inbox and backup jobs just send you one Telegram line saying so. Everything else works without it.
// 4. Go back to the editor, pick automationsSetup in the function menu, tap Run. Approve the permissions
//    (Gmail, Calendar, Drive, Sheets, external requests). You get a Telegram test line when it is done.
// 5. If a job ever breaks, you get a Telegram line "<job> failed: <why>". Nothing fails silently.
// Running automationsSetup again is safe: it only replaces this file's own triggers.
//
// Jobs and times (Asia/Jakarta):
//   quizLeadsSync   every 30 min   Cek Sinyal Badan leads into HQ people (Indonesian Telegram note)
//   quizLeadsDigest Monday 08:40   last week's quiz leads by coach
//   statementWatch  daily 10:15    credit card statement emails (never opens attachments)
//   pscCoach        daily 21:10    10K PSV pace, pending list, top 3 moves
//   journalDraft    daily 22:00    tonight's journal draft in the journaldraft tab
//   inboxToBrain    daily 21:50    HQ inbox notes into GitHub ajthereal/Brain inbox/inbox.md
//   brainBackup     Sunday 03:00   zip backups of three GitHub repos into Drive "Brain backups"
//   devotion        daily 06:14    Psalm of the day, one question, one prayer prompt
//   instagramNudge  daily 11:45    Story idea (and Reel on Mon, Wed, Fri)
//   teamNudge       daily 09:30    Monitoring nudges, sent only when something needs you (also as HQ pushes with notify.gs)
//
// teamDataAgeLine_() is for the morning message. In telegram.gs, inside tgMorning(), add after the
// "Goal:" line and before tgSend_:   const age = teamDataAgeLine_(); if (age) lines.push(tgEsc_(age));

const AU_TZ = 'Asia/Jakarta';
const AU_QUIZ_ID = '1yHdiK7L0D8T37zbj6ZB-NBk6dZMbjvdrdQKgliL9ZsQ';
const AU_URL = 'https://ajthereal.github.io/hq/';
const AU_PSV_SCOPE = 'PT. ALVACY HANA UTAMA';
const AU_JOBS = ['quizLeadsSync', 'quizLeadsDigest', 'statementWatch', 'pscCoach', 'journalDraft', 'inboxToBrain', 'brainBackup', 'devotion', 'instagramNudge', 'teamNudge'];

// ---------- setup ----------
function automationsSetup() {
  ScriptApp.getProjectTriggers().forEach(t => { if (AU_JOBS.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  const daily = (fn, h, m) => ScriptApp.newTrigger(fn).timeBased().everyDays(1).atHour(h).nearMinute(m).inTimezone(AU_TZ).create();
  ScriptApp.newTrigger('quizLeadsSync').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('quizLeadsDigest').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(8).nearMinute(40).inTimezone(AU_TZ).create();
  daily('statementWatch', 10, 15);
  daily('pscCoach', 21, 10);
  daily('journalDraft', 22, 0);
  daily('inboxToBrain', 21, 50);
  ScriptApp.newTrigger('brainBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).nearMinute(0).inTimezone(AU_TZ).create();
  daily('devotion', 6, 14);
  daily('instagramNudge', 11, 45);
  daily('teamNudge', 9, 30);
  au_chat_('auto', 'system', 'Automations are on', 'Automations are on: ' + AU_JOBS.length + ' jobs scheduled. Quiz leads sync every 30 minutes.', false);
}

// ---------- shared helpers ----------
function au_run_(name, fn) {
  try { fn(); }
  catch (e) {
    const why = String((e && e.message) || e).slice(0, 300);
    try { au_chat_('auto', 'system', name + ' failed', tgEsc_(name + ' failed: ' + why), true, '?go=chat'); } catch (e2) { Logger.log(name + ' failed: ' + why + ' (and the message failed: ' + e2 + ')'); }
  }
}
// One door for outbound messages. HQ Chat (chat.gs) when it is pasted in, the old Telegram message until then.
// text is Telegram HTML (hqChat strips the tags). push true buzzes the phone.
function au_chat_(tgKind, kind, title, text, push, url) {
  if (typeof hqChat === 'function') { hqChat(kind, title, text, url || '?go=chat:' + kind, !!push); return; }
  tgSend_(tgKind, text);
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
    const coach = String(r[3]).trim(), c = coach.toLowerCase();
    const lead = { row: i + 1, r: r, coach: coach, id: '' };
    (c === 'aj' || c.indexOf('jonathan') > -1 ? own : team).push(lead);
  }
  if (!own.length && !team.length) return;

  const errs = [], ownLines = [], teamLines = [];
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
          ownLines.push('• ' + tgEsc_(nama) + ' (coach ' + tgEsc_(L.coach) + ') — skor ' + tgEsc_(total) + '/100, mau ' + tgEsc_(mau) + ' — ' + L.state);
          L.nama = nama; L.total = total; L.mau = mau; L.saved = true;
        } catch (e) { errs.push(nama + ': ' + ((e && e.message) || e)); }
      });
    } finally { lock.releaseLock(); }
  }
  team.forEach(L => {
    const r = L.r;
    teamLines.push('• ' + tgEsc_(au_one_(r[5]) || 'Tanpa nama') + ' — coach ' + tgEsc_(L.coach || 'belum ditentukan') + ', skor ' + tgEsc_(au_one_(r[10])) + '/100, mau ' + tgEsc_(au_one_(r[9])));
  });
  if (typeof hqChat === 'function') {
    // one live push per new lead of mine, the coach is always in the text
    own.filter(L => L.saved).forEach(L => {
      const coach = L.coach || 'not set';
      hqChat('leads', 'New lead: ' + L.nama, 'Coach ' + coach + ' · score ' + L.total + '/100 · wants ' + L.mau + (L.state ? ' · ' + L.state : ''),
        L.id ? '?go=person:' + encodeURIComponent(L.id) : '?go=people', true);
    });
    // other coaches' leads: one quiet message, coach named on every line
    if (teamLines.length) hqChat('leads', 'Team leads', teamLines.length + (teamLines.length === 1 ? ' lead' : ' leads') + ' for other coaches (info only)\n' + teamLines.join('\n'), '?go=chat:leads', false);
  } else {
    const parts = [];
    if (ownLines.length) parts.push('<b>Leads kamu (masuk CRM)</b>\n' + ownLines.join('\n'));
    if (teamLines.length) parts.push('<b>Leads tim (info saja)</b>\n' + teamLines.join('\n'));
    if (parts.length) tgSend_('leads', parts.join('\n\n'));
  }
  team.forEach(L => { au_setCell_(qs, L.row, 25, 'Lewati (coach lain)'); }); // after the message went out
  if (errs.length) throw new Error(errs.length + ' lead(s) not saved: ' + errs.join('; '));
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
      const d = au_dn_(au_dayOf_(r[0])); if (d == null || d < s || d > e) return;
      const st = String(r[2]).trim().toLowerCase(), coach = String(r[3]).trim() || '(unassigned)';
      if (st === 'lead masuk') { o.nLeads++; o.leads.push({ coach: coach, name: au_one_(r[5]) || 'Tanpa nama', score: au_one_(r[10]), day: au_dayOf_(r[0]), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d * 864e5).getUTCDay()] }); }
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
  au_chat_('digest', 'leads', 'Quiz leads last week', lines.join('\n'), false, '?go=chat:leads');
}

// ---------- 3. card statements ----------
function statementWatch() { au_run_('statementWatch', au_statementWatch_); }
function au_statementWatch_() {
  const banks = [['kartukreditbca@bca.co.id', 'BCA'], ['creditcard.estatement@cimbniaga.co.id', 'CIMB Niaga'], ['uobicard@e-statement.id', 'UOB'], ['estatement@kartukredit.bri.co.id', 'BRI']];
  const q = 'newer_than:1d ((from:kartukreditbca@bca.co.id subject:Statement) OR from:creditcard.estatement@cimbniaga.co.id OR from:uobicard@e-statement.id OR from:estatement@kartukredit.bri.co.id OR subject:"Jatuh Tempo" OR subject:"Billing Statement" OR subject:"Lembar Tagihan")';
  const p = PropertiesService.getScriptProperties();
  let seen = []; try { seen = JSON.parse(p.getProperty('AU_STMT_SEEN') || '[]'); } catch (e) { seen = []; }
  const found = [], cutoff = Date.now() - 36 * 36e5;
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
// Returns a line for tgMorning, or "" when the team data is fresh. Never throws.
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
  const cap = lines.slice(0, 8);
  if (typeof hqChat === 'function') {
    // live push only for stale team data, everything else lands quietly in HQ Chat as one message
    const plain = x => String(x).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const stale = lines.filter(l => /^Team data is \d+ days old/.test(plain(l))), rest = lines.filter(l => stale.indexOf(l) < 0);
    if (rest.length) hqChat('monitoring', 'Monitoring', rest.join('\n'), '?go=monitoring', false);
    stale.forEach(l => hqChat('monitoring', 'Monitoring', plain(l), '?go=monitoring', true));
  } else {
    tgSend_('teamnudge', '<b>Monitoring: ' + lines.length + (lines.length === 1 ? ' thing needs' : ' things need') + ' you</b>\n' + cap.join('\n') + (lines.length > cap.length ? '\nand ' + (lines.length - cap.length) + ' more in HQ, Monitoring, Focus' : ''));
  }
}
