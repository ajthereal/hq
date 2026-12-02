// Bao food diary backend. Lives in the same Apps Script project as apps-script.gs (it reuses ss_() from that file).
//
// Setup, 4 steps:
// 1. In script.google.com, add a new file called food-diary, paste this whole file in. Then paste the new apps-script.gs too
//    (it has one new line at the top of doPost that hands Bao's requests to this file).
// 2. Get a free Gemini key at https://aistudio.google.com/apikey . In Project Settings > Script properties, add
//    GEMINI_KEY with that key. (Optional: GEMINI_MODEL, or GEMINI_MODELS as a comma-separated fallback list.)
// 3. Pick baoSetup in the function list and press Run. Say yes to the permission questions. Open View > Logs and copy the
//    one-time link that starts with https://ajthereal.github.io/hq/bao/#setup= . Send it to Cynthia, she opens it once on her iPhone.
// 4. Deploy > Manage deployments > pencil > Version: New version > Deploy. Without this the app keeps running the old code.
//
// Add AJ (or anyone else), same app, separate data:
// a. Paste the new food-diary.gs and apps-script.gs, then Deploy > Manage deployments > pencil > New version > Deploy.
// b. Pick baoAddAJ in the function list and press Run. (For someone else: add a small function that calls baoAddUser('name', 'part of their name in Family Health').)
// c. Open View > Logs and copy the setup link. Open it once on AJ's iPhone, then Add to Home Screen.
// Each person only ever sees their own entries. Cynthia's link keeps working, nothing changes for her.

const BAO_TZ = 'Asia/Jakarta';
const BAO_HEAD = {
  foodlog: ['id', 'ts', 'date', 'meal', 'name', 'items', 'kcal', 'kcalLo', 'kcalHi', 'protein', 'portion', 'src', 'photo', 'note', 'void', 'who'],
  foodusual: ['id', 'name', 'kcal', 'protein', 'icon', 'order', 'void', 'need', 'who'],
  baostate: ['key', 'value'],
  healthlog: ['id', 'date', 'pid', 'src', 'metric', 'value', 'unit', 'note', 'grp', 'void']
};
const BAO_METRICS = { weight: ['kg', 5, 250], bodyfat: ['%', 3, 60], muscle: ['%', 5, 70], visceral: ['level', 0.5, 59], bodyage: ['years', 6, 99], rm: ['kcal', 300, 4000] };
const BAO_MEALS = ['breakfast', 'lunch', 'dinner', 'snack', 'drink'];
const BAO_PORTIONS = ['small', 'normal', 'large', 'half'];
const BAO_SRC = ['ai', 'usual', 'manual'];
const BAO_LOAD_ROWS = 6000; // newest foodlog rows read per load, then filtered to the caller
const BAO_USER_ROWS = 2500; // most rows returned to one person
const BAO_SEED = [['u1', 'TRME shake', 0, 0, 'shake', 1, '', 1], ['u2', 'Kopi susu', 150, 3, 'coffee', 2, '', ''],
  ['u3', 'Nasi putih (1 centong)', 180, 3, 'rice', 3, '', ''], ['u4', 'Air putih', 0, 0, 'water', 4, '', '']];
let BAO_SS = null; // spreadsheet object, opened once per request
let BAO_WHO = 'cynthia', BAO_PID = '', BAO_MATCH = 'cynthia'; // who is calling, set from the token in bao_()
const BAO_FLOOR = { f: 1200, m: 1500 };

// Folder, tabs and the who column. Safe to run again.
function baoPrepare_() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('BAO_FOLDER')) {
    const it = DriveApp.getFoldersByName('Bao Food Photos');
    p.setProperty('BAO_FOLDER', (it.hasNext() ? it.next() : DriveApp.createFolder('Bao Food Photos')).getId());
  }
  Object.keys(BAO_HEAD).forEach(n => {
    const s = baoSh_(n);
    if (s.getLastRow() === 0) { s.getRange(1, 1, 1, BAO_HEAD[n].length).setValues([BAO_HEAD[n]]); s.setFrozenRows(1); }
    else baoEnsureWho_(n);
  });
}
// The link must carry the public web app address (ends in /exec). A test address (/dev) would not work on her phone.
function baoUrl_() {
  const set = PropertiesService.getScriptProperties().getProperty('BAO_URL'), url = set || ScriptApp.getService().getUrl();
  if (set ? !(/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(set)) : /\/dev$/.test(url) || !url) return '';
  return url;
}
const BAO_URL_STEPS = 'No setup link was made, because the web app address is not final. Copy the Web app URL ending in /exec from Deploy > Manage deployments, add it in Project Settings > Script properties as BAO_URL (it must start with https://script.google.com/macros/s/ and end with /exec), then run this again.';
function baoLink_(token) {
  const url = baoUrl_();
  if (!url) return null;
  return 'https://ajthereal.github.io/hq/bao/#setup=' + Utilities.base64EncodeWebSafe(Utilities.newBlob(JSON.stringify({ u: url, t: token })).getBytes()).replace(/=+$/, '');
}
function baoRandom_() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let t = ''; for (let i = 0; i < 24; i++) t += chars.charAt(Math.floor(Math.random() * chars.length));
  return t;
}
function baoUsers_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('BAO_USERS') || '{}') || {}; } catch (e) { return {}; }
}

function baoSetup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('BAO_TOKEN')) p.setProperty('BAO_TOKEN', baoRandom_());
  baoPrepare_();
  BAO_WHO = 'cynthia';
  if (!baoRead_('foodusual').length) BAO_SEED.forEach(r => baoAppend_('foodusual', { id: r[0], name: r[1], kcal: r[2], protein: r[3], icon: r[4], order: r[5], void: r[6], need: r[7], who: 'cynthia' }));
  const link = baoLink_(p.getProperty('BAO_TOKEN'));
  Logger.log(link ? 'Bao setup link (send to Cynthia, one time):\n' + link : BAO_URL_STEPS);
  if (!p.getProperty('GEMINI_KEY')) Logger.log('Still to do: add GEMINI_KEY in Project Settings > Script properties.');
}

// Adds another person. who = short code (letters and numbers), nameMatch = part of their name in Family Health.
function baoAddUser(who, nameMatch) {
  who = String(who || '').toLowerCase();
  if (!/^[a-z0-9]{1,20}$/.test(who) || who === 'cynthia') { Logger.log('Pick a short code with letters and numbers only, and not "cynthia".'); return; }
  const m = String(nameMatch || '').toLowerCase();
  const hits = m ? baoRead_('healthpeople').filter(r => String(r.name || '').toLowerCase().indexOf(m) > -1) : [];
  if (hits.length !== 1) { Logger.log(hits.length ? 'More than one person matches "' + nameMatch + '": ' + hits.map(r => r.name).join(', ') + '. Use a longer part of the name.' : 'Nobody in Family Health has a name containing "' + nameMatch + '". Nothing was added.'); return; }
  const p = PropertiesService.getScriptProperties(), users = baoUsers_();
  let tok = Object.keys(users).filter(t => users[t].who === who)[0];
  if (!tok) { tok = baoRandom_(); users[tok] = { who: who, pid: hits[0].id, match: m }; p.setProperty('BAO_USERS', JSON.stringify(users)); }
  baoPrepare_();
  const link = baoLink_(tok);
  Logger.log(link ? 'Bao setup link for ' + hits[0].name + ' (' + who + '). Open it once on their iPhone:\n' + link : BAO_URL_STEPS);
}
function baoAddAJ() { baoAddUser('aj', 'Ivan'); }

function bao_(b) {
  const p = PropertiesService.getScriptProperties(), legacy = p.getProperty('BAO_TOKEN'), users = baoUsers_();
  if (!legacy && !Object.keys(users).length) return { error: 'setup', message: 'Bao is not set up yet. Ask AJ to run baoSetup.' };
  const tk = typeof b.token === 'string' ? b.token : '';
  const u = tk && Object.prototype.hasOwnProperty.call(users, tk) ? users[tk] : null; // own keys only: "constructor", "__proto__" etc. never match
  if (u && typeof u === 'object' && typeof u.who === 'string' && /^[a-z0-9]{1,20}$/.test(u.who) && u.who !== 'undefined' && u.who !== 'null') { BAO_WHO = u.who; BAO_PID = typeof u.pid === 'string' ? u.pid : ''; BAO_MATCH = typeof u.match === 'string' && u.match ? u.match : BAO_WHO; }
  else if (tk && legacy && tk === legacy) { BAO_WHO = 'cynthia'; BAO_PID = ''; BAO_MATCH = 'cynthia'; } // the original link
  else return { error: 'token', message: 'This Bao link is not valid any more. Ask AJ for a new one.' };
  const a = b.action;
  if (a === 'load') return baoLoad_();
  if (a === 'estimate') return baoEstimate_(b);
  if (a === 'estimatetext') return baoEstimateText_(b);
  const writes = { log: baoLog_, void: baoVoid_, edit: baoEdit_, weighsave: baoWeighSave_, state: baoState_, usual: baoUsual_, photo: baoPhoto_ };
  if (!writes[a]) return { error: 'bad-request', message: 'The app asked for something this server does not know.' };
  const lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) { return { error: 'busy', message: 'The sheet is busy. It will try again in a moment.' }; }
  try { return writes[a](b); } finally { lock.releaseLock(); }
}

function baoToday_() { return Utilities.formatDate(new Date(), BAO_TZ, 'yyyy-MM-dd'); }
function baoDaysAgo_(n) { return Utilities.formatDate(new Date(Date.now() - n * 86400000), BAO_TZ, 'yyyy-MM-dd'); }
const BAO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BAO_TS_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
function baoNum_(x, lo, hi) { const n = Number(x); return isFinite(n) && x !== '' && x !== null && n >= lo && n <= hi ? n : NaN; }

// Sheet access: the spreadsheet is opened once per request.
function baoSh_(n) {
  if (!BAO_SS) BAO_SS = ss_();
  return BAO_SS.getSheetByName(n) || BAO_SS.insertSheet(n);
}
// Reads a tab as objects. With maxRows it reads only the newest rows.
function baoRead_(n, maxRows) {
  const s = baoSh_(n), lr = s.getLastRow(), lc = s.getLastColumn();
  if (lr < 2 || !lc) return [];
  const h = s.getRange(1, 1, 1, lc).getValues()[0].map(String);
  const first = maxRows && lr - 1 > maxRows ? lr - maxRows + 1 : 2;
  const v = s.getRange(first, 1, lr - first + 1, lc).getValues();
  return v.map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = String(r[i]); }); return o; });
}
// Appends one row without touching the rest of the tab. Cells are text so dates stay as typed.
// Header cells are used as they are (blank ones keep their column), so nothing shifts.
function baoAppend_(n, obj) {
  const s = baoSh_(n);
  baoEnsureWho_(n);
  const lc = s.getLastColumn();
  let h = lc ? s.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
  if (!h.length || !h.some(String)) { h = BAO_HEAD[n]; s.getRange(1, 1, 1, h.length).setValues([h]); }
  if ((n === 'foodlog' || n === 'foodusual') && obj.who == null) obj = Object.assign({}, obj, { who: BAO_WHO });
  const r = Math.max(s.getLastRow(), 1) + 1;
  const g = s.getRange(r, 1, 1, h.length);
  g.setNumberFormat('@');
  g.setValues([h.map(k => k && obj[k] != null ? String(obj[k]) : '')]);
}
// Old tabs get a "who" column added on the right. Rows without a value belong to cynthia.
const BAO_WHO_DONE = {};
function baoEnsureWho_(n) {
  if ((n !== 'foodlog' && n !== 'foodusual') || BAO_WHO_DONE[n]) return;
  BAO_WHO_DONE[n] = true;
  const s = baoSh_(n), lc = s.getLastColumn();
  if (!lc) return;
  const h = s.getRange(1, 1, 1, lc).getValues()[0].map(String);
  if (h.indexOf('who') < 0 && h.some(String)) s.getRange(1, lc + 1).setValue('who');
}
function baoRowWho_(r) { return r.who || 'cynthia'; }
// Row number of the newest row with this id that belongs to the caller, or 0. Other people's rows are never found.
function baoFindOwn_(n, id) {
  const s = baoSh_(n), lr = s.getLastRow();
  if (lr < 2) return 0;
  const h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String), ci = h.indexOf('id') + 1, wi = h.indexOf('who') + 1;
  if (!ci) return 0;
  const ids = s.getRange(2, ci, lr - 1, 1).getValues(), ws = wi ? s.getRange(2, wi, lr - 1, 1).getValues() : null;
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(id) && ((ws ? String(ws[i][0]) : '') || 'cynthia') === BAO_WHO) return i + 2;
  }
  return 0;
}
function baoSetCell_(n, rowIdx, col, val) {
  const s = baoSh_(n);
  const h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  const c = h.indexOf(col) + 1;
  if (!c) throw new Error('Column ' + col + ' is missing in ' + n);
  const g = s.getRange(rowIdx, c); g.setNumberFormat('@'); g.setValue(String(val));
}
// Returns the sheet row number (1-based) of the last row whose column "col" equals val, or 0.
function baoFind_(n, col, val) {
  const s = baoSh_(n);
  if (s.getLastRow() < 2) return 0;
  const h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  const c = h.indexOf(col) + 1;
  if (!c) return 0;
  const v = s.getRange(2, c, s.getLastRow() - 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(val)) return i + 2;
  return 0;
}
function baoRowObj_(n, rowIdx) {
  const s = baoSh_(n);
  const h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  const v = s.getRange(rowIdx, 1, 1, h.length).getValues()[0];
  const o = {}; h.forEach((k, i) => { if (k) o[k] = String(v[i]); }); return o;
}

function baoPerson_() {
  const rows = baoRead_('healthpeople');
  const byId = BAO_PID ? rows.filter(r => r.id === BAO_PID)[0] : null;
  return byId || rows.filter(r => String(r.name || '').toLowerCase().indexOf(BAO_MATCH) > -1)[0] || null;
}
function baoPid_(person) { return BAO_PID || (person && person.id) || BAO_WHO; }

function baoLoad_() {
  const since = baoDaysAgo_(120), person = baoPerson_(), pid = baoPid_(person);
  const logs = baoRead_('foodlog', BAO_LOAD_ROWS).filter(r => baoRowWho_(r) === BAO_WHO && r.void !== '1' && r.date >= since).slice(-BAO_USER_ROWS);
  logs.forEach(r => { delete r.photo; delete r.items; delete r.who; });
  let usual = baoRead_('foodusual').filter(r => baoRowWho_(r) === BAO_WHO);
  if (!usual.length) { // first time for this person: give them the starting usuals
    const lock = LockService.getScriptLock();
    try { lock.waitLock(20000); } catch (e) { return { error: 'busy', message: 'The sheet is busy. It will try again in a moment.' }; }
    try {
      if (!baoRead_('foodusual').some(r => baoRowWho_(r) === BAO_WHO)) {
        BAO_SEED.forEach(r => baoAppend_('foodusual', { id: (BAO_WHO === 'cynthia' ? '' : BAO_WHO + '-') + r[0], name: r[1], kcal: r[2], protein: r[3], icon: r[4], order: r[5], void: r[6], need: r[7], who: BAO_WHO }));
      }
    } finally { lock.releaseLock(); }
    usual = baoRead_('foodusual').filter(r => baoRowWho_(r) === BAO_WHO);
  }
  usual = usual.filter(r => r.void !== '1'); usual.forEach(r => { delete r.who; });
  const state = {}, pre = BAO_WHO === 'cynthia' ? '' : BAO_WHO + ':';
  baoRead_('baostate').forEach(r => {
    if (pre) { if (r.key.indexOf(pre) === 0) state[r.key.slice(pre.length)] = r.value; }
    else if (r.key.indexOf(':') < 0) state[r.key] = r.value;
  });
  const hl = baoRead_('healthlog').filter(r => r.pid === pid && r.void !== '1');
  const health = hl.filter(r => BAO_METRICS[r.metric]).map(r => ({ id: r.id, date: r.date, metric: r.metric, value: r.value, unit: r.unit }));
  const hh = hl.filter(r => r.metric === 'height').sort((a, c) => (a.date < c.date ? -1 : 1)).pop();
  const profile = person ? { who: BAO_WHO, name: person.short || String(person.name || '').split(' ')[0], sex: person.sex === 'm' ? 'm' : 'f', dob: person.dob || '', height: hh ? Number(hh.value) : null } : { who: BAO_WHO, name: '', sex: 'f', dob: '', height: hh ? Number(hh.value) : null };
  return { ok: true, today: baoToday_(), logs: logs, usual: usual, state: state, health: health, profile: profile };
}

function baoLog_(b) {
  const e = b.entry || {};
  if (!e.id || !e.name) return { error: 'bad-request', message: 'The entry is missing a name.' };
  if (baoFindOwn_('foodlog', e.id)) return { ok: true, dup: true };
  const kcal = baoNum_(e.kcal, 0, 5000);
  if (isNaN(kcal)) return { error: 'bad-request', message: 'Calories should be between 0 and 5000.' };
  const prot = e.protein == null || e.protein === '' ? 0 : baoNum_(e.protein, 0, 500);
  if (isNaN(prot)) return { error: 'bad-request', message: 'Protein should be between 0 and 500 g.' };
  const ts = e.ts || Utilities.formatDate(new Date(), BAO_TZ, 'yyyy-MM-dd HH:mm'), date = e.date || ts.slice(0, 10);
  if (!BAO_TS_RE.test(ts) || !BAO_DATE_RE.test(date) || date > baoToday_() || ts.slice(0, 10) !== date) return { error: 'bad-request', message: 'The date of this entry is not valid.' };
  const lo = e.kcalLo === '' || e.kcalLo == null ? '' : baoNum_(e.kcalLo, 0, 5000), hi = e.kcalHi === '' || e.kcalHi == null ? '' : baoNum_(e.kcalHi, 0, 5000);
  baoAppend_('foodlog', {
    id: String(e.id).slice(0, 40), ts: ts, date: date, meal: BAO_MEALS.indexOf(e.meal) > -1 ? e.meal : 'snack', name: String(e.name).slice(0, 120),
    items: typeof e.items === 'string' ? e.items.slice(0, 2000) : JSON.stringify(e.items || []).slice(0, 2000),
    kcal: Math.round(kcal), kcalLo: isNaN(lo) ? '' : lo, kcalHi: isNaN(hi) ? '' : hi, protein: Math.round(prot),
    portion: BAO_PORTIONS.indexOf(e.portion) > -1 ? e.portion : 'normal', src: BAO_SRC.indexOf(e.src) > -1 ? e.src : 'manual',
    photo: String(e.photo || '').slice(0, 80), note: String(e.note || '').slice(0, 300), void: '', who: BAO_WHO
  });
  return { ok: true };
}
function baoVoid_(b) {
  const r = baoFindOwn_('foodlog', b.id);
  if (r) baoSetCell_('foodlog', r, 'void', '1');
  return { ok: true };
}
function baoEdit_(b) {
  const r = baoFindOwn_('foodlog', b.id);
  if (!r) return { error: 'not-found', message: 'That entry is not in the sheet any more.' };
  const old = baoRowObj_('foodlog', r), f = b.fields || {};
  const nid = String(b.newId || ('f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5))).slice(0, 40);
  const copy = {}; Object.keys(old).forEach(k => { copy[k] = old[k]; });
  if (f.kcal != null) {
    const k = baoNum_(f.kcal, 0, 5000);
    if (isNaN(k)) return { error: 'bad-request', message: 'Calories should be between 0 and 5000.' };
    copy.kcal = String(Math.round(k));
    if (Math.round(k) !== Math.round(Number(old.kcal))) { copy.kcalLo = ''; copy.kcalHi = ''; } // the old range no longer fits
  }
  if (f.protein != null) {
    const p = baoNum_(f.protein, 0, 500);
    if (isNaN(p)) return { error: 'bad-request', message: 'Protein should be between 0 and 500 g.' };
    copy.protein = String(Math.round(p));
  }
  if (f.name != null) { if (!String(f.name).trim()) return { error: 'bad-request', message: 'The entry needs a name.' }; copy.name = String(f.name).slice(0, 120); }
  if (f.meal != null && BAO_MEALS.indexOf(f.meal) > -1) copy.meal = f.meal;
  if (f.portion != null && BAO_PORTIONS.indexOf(f.portion) > -1) copy.portion = f.portion;
  if (f.note != null) copy.note = String(f.note).slice(0, 300);
  if (!baoFindOwn_('foodlog', nid)) { copy.id = nid; copy.void = ''; copy.who = BAO_WHO; baoAppend_('foodlog', copy); }
  baoSetCell_('foodlog', r, 'void', '1');
  return { ok: true, id: nid };
}
function baoState_(b) {
  if (!/^[A-Za-z0-9_]{1,30}$/.test(String(b.key || ''))) return { error: 'bad-request', message: 'Bad setting name.' };
  const key = (BAO_WHO === 'cynthia' ? '' : BAO_WHO + ':') + b.key; // cynthia keeps her original unprefixed keys
  const val = String(b.value == null ? '' : b.value).slice(0, 4000);
  const r = baoFind_('baostate', 'key', key);
  if (r && b.key === 'start') return { ok: true, kept: true }; // the start date is set once and never moved
  if (r) baoSetCell_('baostate', r, 'value', val); else baoAppend_('baostate', { key: key, value: val });
  return { ok: true };
}
function baoUsual_(b) {
  const u = b.row || {};
  if (!u.id || !u.name) return { error: 'bad-request', message: 'The usual needs a name.' };
  if (u.kcal != null && u.kcal !== '' && isNaN(baoNum_(u.kcal, 0, 3000))) return { error: 'bad-request', message: 'Calories should be between 0 and 3000.' };
  if (u.protein != null && u.protein !== '' && isNaN(baoNum_(u.protein, 0, 500))) return { error: 'bad-request', message: 'Protein should be between 0 and 500 g.' };
  const r = baoFindOwn_('foodusual', u.id);
  const keys = ['name', 'kcal', 'protein', 'icon', 'order', 'void', 'need'];
  if (r) { keys.forEach(k => { if (u[k] != null) baoSetCell_('foodusual', r, k, String(u[k]).slice(0, 80)); }); }
  else { const o = { id: u.id, who: BAO_WHO }; keys.forEach(k => { o[k] = u[k] == null ? '' : String(u[k]).slice(0, 80); }); baoAppend_('foodusual', o); }
  return { ok: true };
}
function baoWeighSave_(b) {
  const v = b.values || {}, d = String(b.date || '');
  if (!BAO_DATE_RE.test(d) || d > baoToday_()) return { error: 'bad-request', message: 'Pick a date that is not in the future.' };
  if (v.weight == null || v.weight === '') return { error: 'bad-request', message: 'Weight is needed for a weigh-in.' };
  const keys = Object.keys(BAO_METRICS).filter(k => v[k] != null && v[k] !== '');
  for (let i = 0; i < keys.length; i++) {
    const m = BAO_METRICS[keys[i]];
    if (isNaN(baoNum_(v[keys[i]], m[1], m[2]))) return { error: 'bad-request', message: keys[i] + ' should be between ' + m[1] + ' and ' + m[2] + ' ' + m[0] + '.' };
  }
  const grp = String(b.grp || ('g' + Date.now().toString(36))).slice(0, 40);
  if (baoFind_('healthlog', 'grp', grp)) return { ok: true, dup: true };
  const pid = baoPid_(baoPerson_());
  keys.forEach((k, i) => baoAppend_('healthlog', {
    id: grp + i + Math.random().toString(36).slice(2, 5), date: d, pid: pid, src: 'Omron', metric: k,
    value: String(Number(v[k])), unit: BAO_METRICS[k][0], note: 'via Bao', grp: grp, void: ''
  }));
  return { ok: true, count: keys.length };
}

// Estimate: only the Gemini call, so it returns fast on a weak connection. A finished estimate is cached for 6 hours by photo id so a retry never asks Gemini twice.
// The phone sends the archive photo afterwards with the photo action.
function baoEstimate_(b) {
  const p = PropertiesService.getScriptProperties();
  const key = p.getProperty('GEMINI_KEY');
  if (!key) return { error: 'nokey', message: 'Photos cannot be looked at yet. AJ needs to add the Gemini key.' };
  const img = String(b.image || ''), pid = String(b.photoId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40), fid = pid ? BAO_WHO + '-' + pid : '';
  if (img.length < 500) return { error: 'bad-request', message: 'The photo did not arrive. Please try again.' };
  if (img.length > 6000000) return { error: 'bad-request', message: 'The photo is too big. Please try again.' };
  const cache = CacheService.getScriptCache(), ck = fid ? 'bao-est-' + fid : '';
  if (ck) { const hit = cache.get(ck); if (hit) { try { return JSON.parse(hit); } catch (e) { /* ask again */ } } }
  const prompt = 'You are an expert in Indonesian and Asian home cooking, street food and restaurant food. Look at the photo and estimate what was eaten. ' +
    'Estimate realistic portions as served (a typical Indonesian plate, not a diet portion). Include cooking oil, santan (coconut milk), sauces and sugar in drinks. ' +
    'Give a range because photos are uncertain. If the photo is not food or drink, set isFood to false and say so in message. ' +
    (b.hint ? 'The person says: ' + String(b.hint).slice(0, 200) + '. ' : '') + (b.time ? 'Time taken: ' + String(b.time).slice(0, 20) + '. ' : '') +
    'Reply with JSON only: {"isFood":true,"message":"","name":"short dish name in plain English, Indonesian name in brackets if useful",' +
    '"items":[{"name":"","grams":0,"kcal":0,"protein":0}],"kcal":0,"kcalLo":0,"kcalHi":0,"protein":0,"confidence":"low|medium|high"}. ' +
    'kcal is the best guess for everything on the plate, protein is total grams.';
  const t0 = Date.now();
  const r = baoCall_(key, p, [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: img } }]);
  const out = baoShape_(r, '');
  Logger.log('estimate total ' + (Date.now() - t0) + ' ms, image ' + Math.round(img.length * 0.75 / 1024) + ' KB, ' + (out.ok ? 'ok' : out.error));
  if (ck && out.ok) { try { cache.put(ck, JSON.stringify(out), 21600); } catch (err) { /* caching is optional */ } }
  return out;
}

// Archive photo, sent by the phone after the entry was logged. Idempotent by file name. Links the foodlog rows that carry this photo id.
function baoPhoto_(b) {
  const pid = String(b.photoId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40), img = String(b.image || '');
  if (!pid || img.length < 500) return { error: 'bad-request', message: 'The photo did not arrive.' };
  if (img.length > 6000000) return { error: 'bad-request', message: 'The photo is too big to keep.' };
  const t0 = Date.now(), p = PropertiesService.getScriptProperties(), fname = 'bao-' + BAO_WHO + '-' + pid + '.jpg';
  let fid = '';
  try {
    const folder = DriveApp.getFolderById(p.getProperty('BAO_FOLDER')), ex = folder.getFilesByName(fname);
    fid = ex.hasNext() ? ex.next().getId() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(img), 'image/jpeg', fname)).getId();
  } catch (err) { return { error: 'server', message: 'The photo could not be saved to Drive yet. It will try again.' }; }
  const rowIdx = baoFind_('foodlog', 'photo', pid);
  if (rowIdx) { try { baoSetCell_('foodlog', rowIdx, 'photo', fid); } catch (err) { /* the file is saved, linking is optional */ } }
  Logger.log('photo saved in ' + (Date.now() - t0) + ' ms, ' + Math.round(img.length * 0.75 / 1024) + ' KB, linked ' + (rowIdx ? 'yes' : 'no'));
  return { ok: true, linked: !!rowIdx };
}

// Guess calories from a typed description. Text only: no photo, no Drive file. Cached 6 hours per person and text.
function baoEstimateText_(b) {
  const p = PropertiesService.getScriptProperties();
  const key = p.getProperty('GEMINI_KEY');
  if (!key) return { error: 'nokey', message: 'Guessing cannot be done yet. AJ needs to add the Gemini key.' };
  const text = String(b.text || '').replace(/\s+/g, ' ').trim();
  if (text.length < 2) return { error: 'bad-request', message: 'Write what you had first, at least a few letters.' };
  if (text.length > 300) return { error: 'bad-request', message: 'That is a bit long. Keep it under 300 characters.' };
  const cache = CacheService.getScriptCache();
  const ck = 'bao-txt-' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, BAO_WHO + '|' + text.toLowerCase())).slice(0, 40);
  const hit = cache.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (e) { /* ask again */ } }
  const prompt = 'You are an expert in Indonesian and Asian home cooking, street food and restaurant food. Estimate what was eaten from this description: "' + text.replace(/"/g, "'") + '". ' +
    'Estimate realistic portions as served (a typical Indonesian plate, not a diet portion) unless the description gives amounts. Include cooking oil, santan (coconut milk), sauces and sugar in drinks. ' +
    'Give a range because descriptions are uncertain. If the text is not food or drink, set isFood to false and say so in message. ' + (b.time ? 'Time: ' + String(b.time).slice(0, 20) + '. ' : '') +
    'Reply with JSON only: {"isFood":true,"message":"","name":"short dish name in plain English, Indonesian name in brackets if useful",' +
    '"items":[{"name":"","grams":0,"kcal":0,"protein":0}],"kcal":0,"kcalLo":0,"kcalHi":0,"protein":0,"confidence":"low|medium|high"}. ' +
    'kcal is the best guess for everything described, protein is total grams.';
  const t0 = Date.now();
  const out = baoShape_(baoCall_(key, p, [{ text: prompt }]), '');
  Logger.log('estimatetext total ' + (Date.now() - t0) + ' ms, ' + (out.ok ? 'ok' : out.error));
  if (out.ok) { try { cache.put(ck, JSON.stringify(out), 21600); } catch (err) { /* caching is optional */ } }
  return out;
}

function baoCall_(key, p, parts) {
  const list = String(p.getProperty('GEMINI_MODELS') || '').split(',').map(x => x.trim()).filter(Boolean);
  const models = list.length ? list : [p.getProperty('GEMINI_MODEL') || 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
  const payload = JSON.stringify({
    contents: [{ parts: parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
  });
  const t0 = Date.now();
  let code = 0, txt = '', used = '';
  for (let i = 0; i < models.length; i++) {
    if (i > 0 && Date.now() - t0 > 35000) { Logger.log('Gemini: out of time, skipping ' + models[i]); break; }
    const tries = i === 0 ? 2 : 1; // one short retry on the first model only
    for (let k = 0; k < tries; k++) {
      const tt = Date.now();
      try {
        const res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(models[i]) + ':generateContent', {
          method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key }, payload: payload
        });
        code = res.getResponseCode(); txt = res.getContentText();
      } catch (err) { code = -1; txt = ''; }
      Logger.log('Gemini ' + models[i] + ' try ' + (k + 1) + ': status ' + code + ' in ' + (Date.now() - tt) + ' ms');
      if (code === 200) { used = models[i]; break; }
      const retryable = code === -1 || code === 429 || code >= 500;
      if (k + 1 < tries && retryable && Date.now() - t0 < 25000) { Utilities.sleep(2000); continue; }
      break;
    }
    if (code === 200 || code === 401 || code === 403 || code === 400) break;
  }
  return { code: code, txt: txt, used: used };
}

function baoShape_(r, photo) {
  const code = r.code, txt = r.txt, used = r.used;
  if (code === 401 || code === 403) return { error: 'gemini', message: 'The photo service refused the key. AJ needs to check the Gemini key.', photo: photo };
  if (code === 400) return { error: 'badphoto', message: 'That photo could not be used. Try another one, or type the calories.', photo: photo };
  if (code !== 200) return { error: 'busy', message: 'The photo service is busy right now. It will try again.', photo: photo };
  let o;
  try {
    const t = JSON.parse(txt).candidates[0].content.parts.map(x => x.text || '').join('');
    o = JSON.parse(t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());
  } catch (err) { return { error: 'bad-answer', message: 'The answer for that photo could not be read. Try again, or type the calories.', photo: photo }; }
  if (o.isFood === false) return { error: 'notfood', message: o.message ? String(o.message).slice(0, 160) : 'That does not look like food.', photo: photo };
  const num = (x) => { const n = Math.round(Number(x)); return isFinite(n) && n >= 0 ? n : 0; };
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 12).map(i => ({ name: String(i.name || '').slice(0, 60), grams: num(i.grams), kcal: num(i.kcal), protein: num(i.protein) }));
  const kcal = num(o.kcal) || items.reduce((s, i) => s + i.kcal, 0);
  if (!kcal) return { error: 'bad-answer', message: 'Calories could not be worked out for that photo. Type them instead.', photo: photo };
  const lo = num(o.kcalLo) || Math.round(kcal * 0.8), hi = num(o.kcalHi) || Math.round(kcal * 1.2);
  const out = {
    ok: true, photo: photo, name: String(o.name || 'Meal').slice(0, 80), items: items, kcal: kcal, kcalLo: Math.min(lo, kcal), kcalHi: Math.max(hi, kcal),
    protein: num(o.protein) || items.reduce((s, i) => s + i.protein, 0), confidence: String(o.confidence || 'medium'), model: used
  };
  return out;
}
