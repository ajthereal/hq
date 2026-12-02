// Bao food diary backend. Lives in the same Apps Script project as apps-script.gs (it reuses ss_() from that file).
//
// Setup, 4 steps:
// 1. In script.google.com, add a new file called food-diary, paste this whole file in. Then paste the new apps-script.gs too
//    (it has one new line at the top of doPost that hands Bao's requests to this file).
// 2. Get a free Gemini key at https://aistudio.google.com/apikey . In Project Settings > Script properties, add
//    GEMINI_KEY with that key. (Optional: GEMINI_MODEL, default is gemini-flash-latest.)
// 3. Pick baoSetup in the function list and press Run. Say yes to the permission questions. Open View > Logs and copy the
//    one-time link that starts with https://ajthereal.github.io/hq/bao/#setup= . Send it to Cynthia, she opens it once on her iPhone.
// 4. Deploy > Manage deployments > pencil > Version: New version > Deploy. Without this the app keeps running the old code.

const BAO_TZ = 'Asia/Jakarta';
const BAO_HEAD = {
  foodlog: ['id', 'ts', 'date', 'meal', 'name', 'items', 'kcal', 'kcalLo', 'kcalHi', 'protein', 'portion', 'src', 'photo', 'note', 'void'],
  foodusual: ['id', 'name', 'kcal', 'protein', 'icon', 'order', 'void', 'need'],
  baostate: ['key', 'value'],
  healthlog: ['id', 'date', 'pid', 'src', 'metric', 'value', 'unit', 'note', 'grp', 'void']
};
const BAO_METRICS = { weight: ['kg', 5, 250], bodyfat: ['%', 3, 60], muscle: ['%', 5, 70], visceral: ['level', 0.5, 59], bodyage: ['years', 6, 99], rm: ['kcal', 300, 4000] };
const BAO_MEALS = ['breakfast', 'lunch', 'dinner', 'snack', 'drink'];
const BAO_PORTIONS = ['small', 'normal', 'large', 'half'];
const BAO_SRC = ['ai', 'usual', 'manual'];
const BAO_LOAD_ROWS = 1000; // foodlog rows read per load (newest)
let BAO_SS = null; // spreadsheet object, opened once per request

function baoSetup() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('BAO_TOKEN')) {
    const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let t = ''; for (let i = 0; i < 24; i++) t += chars.charAt(Math.floor(Math.random() * chars.length));
    p.setProperty('BAO_TOKEN', t);
  }
  if (!p.getProperty('BAO_FOLDER')) {
    const it = DriveApp.getFoldersByName('Bao Food Photos');
    p.setProperty('BAO_FOLDER', (it.hasNext() ? it.next() : DriveApp.createFolder('Bao Food Photos')).getId());
  }
  Object.keys(BAO_HEAD).forEach(n => {
    const s = baoSh_(n);
    if (s.getLastRow() === 0) { s.getRange(1, 1, 1, BAO_HEAD[n].length).setValues([BAO_HEAD[n]]); s.setFrozenRows(1); }
  });
  const u = baoSh_('foodusual');
  if (u.getLastRow() < 2) {
    [['u1', 'TRME shake', 0, 0, 'shake', 1, '', 1], ['u2', 'Kopi susu', 150, 3, 'coffee', 2, '', ''],
     ['u3', 'Nasi putih (1 centong)', 180, 3, 'rice', 3, '', ''], ['u4', 'Air putih', 0, 0, 'water', 4, '', '']]
      .forEach(r => baoAppend_('foodusual', { id: r[0], name: r[1], kcal: r[2], protein: r[3], icon: r[4], order: r[5], void: r[6], need: r[7] }));
  }
  const url = ScriptApp.getService().getUrl();
  const json = JSON.stringify({ u: url, t: p.getProperty('BAO_TOKEN') });
  const b64 = Utilities.base64EncodeWebSafe(Utilities.newBlob(json).getBytes()).replace(/=+$/, '');
  Logger.log('Bao setup link (send to Cynthia, one time):\nhttps://ajthereal.github.io/hq/bao/#setup=' + b64);
  if (!p.getProperty('GEMINI_KEY')) Logger.log('Still to do: add GEMINI_KEY in Project Settings > Script properties.');
  if (/\/dev$/.test(url)) Logger.log('Note: this web app URL ends in /dev. Deploy it first (step 4), then run baoSetup again for the final link.');
}

function bao_(b) {
  const tok = PropertiesService.getScriptProperties().getProperty('BAO_TOKEN');
  if (!tok) return { error: 'setup', message: 'Bao is not set up yet. Ask AJ to run baoSetup.' };
  if (b.token !== tok) return { error: 'token', message: 'This Bao link is not valid any more. Ask AJ for a new one.' };
  const a = b.action;
  if (a === 'load') return baoLoad_();
  if (a === 'estimate') return baoEstimate_(b);
  const writes = { log: baoLog_, void: baoVoid_, edit: baoEdit_, weighsave: baoWeighSave_, state: baoState_, usual: baoUsual_ };
  if (!writes[a]) return { error: 'bad-request', message: 'Bao asked for something this server does not know.' };
  const lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (e) { return { error: 'busy', message: 'The sheet is busy. Bao will try again in a moment.' }; }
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
  const lc = s.getLastColumn();
  let h = lc ? s.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
  if (!h.length || !h.some(String)) { h = BAO_HEAD[n]; s.getRange(1, 1, 1, h.length).setValues([h]); }
  const r = Math.max(s.getLastRow(), 1) + 1;
  const g = s.getRange(r, 1, 1, h.length);
  g.setNumberFormat('@');
  g.setValues([h.map(k => k && obj[k] != null ? String(obj[k]) : '')]);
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

function baoPid_() {
  const rows = baoRead_('healthpeople');
  const hit = rows.filter(r => /cynthia/i.test(r.name != null ? r.name : Object.keys(r).map(k => r[k]).join(' ')))[0];
  return hit && hit.id ? hit.id : 'cynthia';
}

function baoLoad_() {
  const since = baoDaysAgo_(120), pid = baoPid_();
  const logs = baoRead_('foodlog', BAO_LOAD_ROWS).filter(r => r.void !== '1' && r.date >= since);
  logs.forEach(r => { delete r.photo; delete r.items; });
  const usual = baoRead_('foodusual').filter(r => r.void !== '1');
  const state = {}; baoRead_('baostate').forEach(r => { state[r.key] = r.value; });
  const health = baoRead_('healthlog').filter(r => r.pid === pid && r.void !== '1' && BAO_METRICS[r.metric])
    .map(r => ({ id: r.id, date: r.date, metric: r.metric, value: r.value, unit: r.unit }));
  return { ok: true, today: baoToday_(), logs: logs, usual: usual, state: state, health: health };
}

function baoLog_(b) {
  const e = b.entry || {};
  if (!e.id || !e.name) return { error: 'bad-request', message: 'The entry is missing a name.' };
  if (baoFind_('foodlog', 'id', e.id)) return { ok: true, dup: true };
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
    photo: String(e.photo || '').slice(0, 80), note: String(e.note || '').slice(0, 300), void: ''
  });
  return { ok: true };
}
function baoVoid_(b) {
  const r = baoFind_('foodlog', 'id', b.id);
  if (r) baoSetCell_('foodlog', r, 'void', '1');
  return { ok: true };
}
function baoEdit_(b) {
  const r = baoFind_('foodlog', 'id', b.id);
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
  if (!baoFind_('foodlog', 'id', nid)) { copy.id = nid; copy.void = ''; baoAppend_('foodlog', copy); }
  baoSetCell_('foodlog', r, 'void', '1');
  return { ok: true, id: nid };
}
function baoState_(b) {
  if (!b.key || String(b.key).length > 40) return { error: 'bad-request', message: 'Bad setting name.' };
  const val = String(b.value == null ? '' : b.value).slice(0, 4000);
  const r = baoFind_('baostate', 'key', b.key);
  if (r && b.key === 'start') return { ok: true, kept: true }; // the start date is set once and never moved
  if (r) baoSetCell_('baostate', r, 'value', val); else baoAppend_('baostate', { key: b.key, value: val });
  return { ok: true };
}
function baoUsual_(b) {
  const u = b.row || {};
  if (!u.id || !u.name) return { error: 'bad-request', message: 'The usual needs a name.' };
  if (u.kcal != null && u.kcal !== '' && isNaN(baoNum_(u.kcal, 0, 3000))) return { error: 'bad-request', message: 'Calories should be between 0 and 3000.' };
  if (u.protein != null && u.protein !== '' && isNaN(baoNum_(u.protein, 0, 500))) return { error: 'bad-request', message: 'Protein should be between 0 and 500 g.' };
  const r = baoFind_('foodusual', 'id', u.id);
  const keys = ['name', 'kcal', 'protein', 'icon', 'order', 'void', 'need'];
  if (r) { keys.forEach(k => { if (u[k] != null) baoSetCell_('foodusual', r, k, String(u[k]).slice(0, 80)); }); }
  else { const o = { id: u.id }; keys.forEach(k => { o[k] = u[k] == null ? '' : String(u[k]).slice(0, 80); }); baoAppend_('foodusual', o); }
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
  const pid = baoPid_();
  keys.forEach((k, i) => baoAppend_('healthlog', {
    id: grp + i + Math.random().toString(36).slice(2, 5), date: d, pid: pid, src: 'Omron', metric: k,
    value: String(Number(v[k])), unit: BAO_METRICS[k][0], note: 'via Bao', grp: grp, void: ''
  }));
  return { ok: true, count: keys.length };
}

// Estimate: the photo id from the phone is the Drive file name, so a retry reuses the file, and a finished
// estimate is cached for 6 hours so a retry never asks Gemini twice.
function baoEstimate_(b) {
  const p = PropertiesService.getScriptProperties();
  const key = p.getProperty('GEMINI_KEY');
  if (!key) return { error: 'nokey', message: 'Bao cannot look at photos yet. AJ needs to add the Gemini key.' };
  const img = String(b.image || ''), pid = String(b.photoId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (img.length < 500) return { error: 'bad-request', message: 'The photo did not arrive. Please try again.' };
  if (img.length > 6000000) return { error: 'bad-request', message: 'The photo is too big. Please try again.' };
  const cache = CacheService.getScriptCache(), ck = pid ? 'bao-est-' + pid : '';
  if (ck) { const hit = cache.get(ck); if (hit) { try { return JSON.parse(hit); } catch (e) { /* ask again */ } } }
  let photo = '';
  try {
    const folder = DriveApp.getFolderById(p.getProperty('BAO_FOLDER')), fname = pid ? 'bao-' + pid + '.jpg' : 'food-' + Utilities.formatDate(new Date(), BAO_TZ, 'yyyyMMdd-HHmmss') + '.jpg';
    const ex = pid ? folder.getFilesByName(fname) : null;
    photo = ex && ex.hasNext() ? ex.next().getId() : folder.createFile(Utilities.newBlob(Utilities.base64Decode(img), 'image/jpeg', fname)).getId();
  } catch (err) { photo = ''; } // the estimate still works if Drive is unhappy
  const model = p.getProperty('GEMINI_MODEL') || 'gemini-flash-latest';
  const prompt = 'You are an expert in Indonesian and Asian home cooking, street food and restaurant food. Look at the photo and estimate what was eaten. ' +
    'Estimate realistic portions as served (a typical Indonesian plate, not a diet portion). Include cooking oil, santan (coconut milk), sauces and sugar in drinks. ' +
    'Give a range because photos are uncertain. If the photo is not food or drink, set isFood to false and say so in message. ' +
    (b.hint ? 'The person says: ' + String(b.hint).slice(0, 200) + '. ' : '') + (b.time ? 'Time taken: ' + String(b.time).slice(0, 20) + '. ' : '') +
    'Reply with JSON only: {"isFood":true,"message":"","name":"short dish name in plain English, Indonesian name in brackets if useful",' +
    '"items":[{"name":"","grams":0,"kcal":0,"protein":0}],"kcal":0,"kcalLo":0,"kcalHi":0,"protein":0,"confidence":"low|medium|high"}. ' +
    'kcal is the best guess for everything on the plate, protein is total grams.';
  let res, code, txt;
  try {
    res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: img } }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      })
    });
    code = res.getResponseCode(); txt = res.getContentText();
  } catch (err) { return { error: 'server', message: 'Bao could not reach the photo service. Try again in a moment, or type the calories.', photo: photo }; }
  if (code === 429) return { error: 'quota', message: 'Bao has looked at too many photos for now. Try again in a minute, or type the calories.', photo: photo };
  if (code === 401 || code === 403) return { error: 'gemini', message: 'The photo service refused the key. AJ needs to check the Gemini key.', photo: photo };
  if (code === 400) return { error: 'badphoto', message: 'Bao could not use that photo. Try another one, or type the calories.', photo: photo };
  if (code !== 200) return { error: 'server', message: 'The photo service had a problem (' + code + '). Try again, or type the calories.', photo: photo };
  let o;
  try {
    const t = JSON.parse(txt).candidates[0].content.parts.map(x => x.text || '').join('');
    o = JSON.parse(t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim());
  } catch (err) { return { error: 'bad-answer', message: 'Bao could not read the answer for that photo. Try again, or type the calories.', photo: photo }; }
  if (o.isFood === false) return { error: 'notfood', message: o.message ? String(o.message).slice(0, 160) : 'That does not look like food.', photo: photo };
  const num = (x) => { const n = Math.round(Number(x)); return isFinite(n) && n >= 0 ? n : 0; };
  const items = (Array.isArray(o.items) ? o.items : []).slice(0, 12).map(i => ({ name: String(i.name || '').slice(0, 60), grams: num(i.grams), kcal: num(i.kcal), protein: num(i.protein) }));
  const kcal = num(o.kcal) || items.reduce((s, i) => s + i.kcal, 0);
  if (!kcal) return { error: 'bad-answer', message: 'Bao could not work out calories for that photo. Type them instead.', photo: photo };
  const lo = num(o.kcalLo) || Math.round(kcal * 0.8), hi = num(o.kcalHi) || Math.round(kcal * 1.2);
  const out = {
    ok: true, photo: photo, name: String(o.name || 'Meal').slice(0, 80), items: items, kcal: kcal, kcalLo: Math.min(lo, kcal), kcalHi: Math.max(hi, kcal),
    protein: num(o.protein) || items.reduce((s, i) => s + i.protein, 0), confidence: String(o.confidence || 'medium')
  };
  if (ck) { try { cache.put(ck, JSON.stringify(out), 21600); } catch (err) { /* caching is optional */ } }
  return out;
}
