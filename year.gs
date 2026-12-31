// The year page in HQ: dreams, photos, the money page, and the notifications through the day.
// Paste steps (iPhone, no computer):
// 1. Open script.google.com, your HQ project. Add a new file and name it year. Paste this whole file in and save.
// 2. Paste the new apps-script.gs over the old one and save. It has the lines that call this file.
// 3. Choose yearSetup in the function menu and press Run once. Allow it when Google asks.
// 4. Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
//
// How it works: everything is in the tab "year" of the HQ Data Sheet (id, kind, data, at), one row per thing, never read by the plain
// tab reads (apps-script.gs refuses it by name). Photos are in the private Drive folder "HQ year photos". A secret dream, and its photo, only comes back with your
// own code, which is not the HQ secret code; only a scrambled form of it is kept. This repo is public: no dream, amount or photo belongs in it.

const YR_TZ = 'Asia/Jakarta', YR_COLS = ['id', 'kind', 'data', 'at'];
// Times can be changed in HQ (2027 > Change the numbers). They are kept in the script's own settings so the 5 minute check stays light.
const YR_TIMES = { am: '09:00', pm: '14:00', eve: '20:30', week: '18:00' };
const YR_SAY = {
  am: ['Go talk to someone', 'Open Closer and start. The rest can wait.', '?go=talk'],
  pm: ['How is it going so far?', 'Tell me who you talked to today.', '?go=report'],
  eve: ['Close the day', 'Add what happened since this afternoon.', '?go=report'],
  week: ['Your week is ready', 'Pick your reels times, then send the two results.', '?go=week']
};

function yearSetup() {
  yrSheet_(); yrFolder_();
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'yearTick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('yearTick').timeBased().everyMinutes(5).create();
  Logger.log('The year page is set up. The messages go out at ' + Object.keys(YR_TIMES).map(k => yrTimes_()[k]).join(', ') + ' (the last one on Sunday only).');
}
// Stops the four messages. The page keeps working. Run yearSetup to start them again.
function yearStop() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'yearTick') ScriptApp.deleteTrigger(t); }); }

// ---------- notifications ----------
// Every 5 minutes: sends a message once, when its time has passed by less than an hour. A push that reached no device is not repeated;
// it is in HQ under Messages from HQ either way.
function yearTick() {
  const now = new Date(), day = Utilities.formatDate(now, YR_TZ, 'yyyy-MM-dd'), min = yrMin_(Utilities.formatDate(now, YR_TZ, 'HH:mm'));
  const p = PropertiesService.getScriptProperties();
  let sent = {}; try { sent = JSON.parse(p.getProperty('YEAR_SENT') || '{}'); } catch (e) { sent = {}; }
  if (sent.day !== day) sent = { day: day };
  yrDue_(yrTimes_(), min, Utilities.formatDate(now, YR_TZ, 'u') === '7', sent).forEach(k => {
    sent[k] = 1; p.setProperty('YEAR_SENT', JSON.stringify(sent)); // marked first, so a slow push never goes out twice
    const m = YR_SAY[k];
    hqChat('daily', m[0], m[1], m[2], true);
  });
}
function yrDue_(times, min, sunday, sent) {
  return Object.keys(YR_TIMES).filter(k => { const t = yrMin_(times[k]); return !sent[k] && (k !== 'week' || sunday) && min >= t && min < t + 60; });
}
function yrMin_(s) { const a = String(s).split(':'); return Number(a[0]) * 60 + Number(a[1]); }
function yrTimes_() {
  let t = {}; try { t = JSON.parse(PropertiesService.getScriptProperties().getProperty('YEAR_TIMES') || '{}'); } catch (e) { t = {}; }
  const o = {}; Object.keys(YR_TIMES).forEach(k => { o[k] = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t[k])) ? t[k] : YR_TIMES[k]; });
  return o;
}

// ---------- doPost action from HQ: year (after the token check in apps-script.gs) ----------
function yearAction_(b) {
  const op = String(b.op || '');
  if (op === 'get') return yrGet_();
  if (op === 'debt') { const r = yrRows_().filter(x => x.kind === 'debt')[0]; return { ok: true, debt: r ? r.data : null }; }
  if (op === 'pic') return yrPic_(b);
  if (['save', 'photo', 'secret'].indexOf(op) < 0) return { error: 'bad-request' };
  yrSheet_();
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { return op === 'save' ? yrSave_(b) : op === 'photo' ? yrPhoto_(b) : yrSecret_(b); } finally { lock.releaseLock(); }
}
// Secret dreams are left out without a word about them.
function yrGet_() {
  const rows = yrRows_(), set = rows.filter(r => r.kind === 'set')[0];
  return { ok: true, set: Object.assign({}, set ? set.data : {}, { times: yrTimes_() }),
    dreams: rows.filter(r => r.kind === 'dream' && !r.data.secret).map(yrDream_),
    days: rows.filter(r => r.kind === 'day').slice(-60).map(r => Object.assign({ id: r.id }, r.data)) };
}
function yrDream_(r) { return Object.assign({}, r.data, { id: r.id }); }
function yrSave_(b) {
  const kind = String(b.kind || ''), id = String(b.id || ''), d = b.data;
  if (['set', 'dream', 'day', 'debt'].indexOf(kind) < 0 || !/^[\w-]{1,60}$/.test(id) || !d || typeof d !== 'object' || Array.isArray(d)) return { error: 'bad-request' };
  const was = yrRows_().filter(r => r.id === id)[0];
  // settings: only what changed is sent, the rest stays
  const s = JSON.stringify(kind === 'set' && was ? Object.assign({}, was.data, d) : d); if (s.length > 20000) return { error: 'server', message: 'That is too long to save' };
  if (was && was.kind !== kind) return { error: 'bad-request' };
  // a secret dream is made, changed or opened up only with the code
  if (kind === 'dream' && (d.secret || (was && was.data.secret))) { const c = yrCode_(b.code); if (c) return c; }
  if (kind === 'set' && d.times) PropertiesService.getScriptProperties().setProperty('YEAR_TIMES', JSON.stringify(d.times));
  const sh = yrSheet_(), n = was ? was.row : sh.getLastRow() + 1;
  sh.getRange(n, 1, 1, 4).setNumberFormat('@').setValues([[id, kind, s, Utilities.formatDate(new Date(), YR_TZ, 'yyyy-MM-dd HH:mm')]]);
  return { ok: true, id: id };
}
function yrSecret_(b) {
  const c = yrCode_(b.code); if (c) return c;
  return { ok: true, dreams: yrRows_().filter(r => r.kind === 'dream' && r.data.secret).map(yrDream_) };
}
// null when the code is right. The first code ever typed becomes the code. Five wrong ones close it for ten minutes.
function yrCode_(code) {
  code = String(code == null ? '' : code).trim();
  if (code.length < 4) return { error: 'code', message: 'Use at least 4 letters or numbers' };
  const p = PropertiesService.getScriptProperties(), have = p.getProperty('YEAR_CODE'), c = CacheService.getScriptCache(), bad = Number(c.get('YEAR_BAD') || 0);
  if (bad >= 5) return { error: 'code', message: 'Too many tries. Wait ten minutes.' };
  let salt = p.getProperty('YEAR_SALT'); if (!salt) { salt = Utilities.getUuid(); p.setProperty('YEAR_SALT', salt); }
  const h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + code, Utilities.Charset.UTF_8));
  if (!have) { p.setProperty('YEAR_CODE', h); return null; }
  if (have === h) return null;
  c.put('YEAR_BAD', String(bad + 1), 600);
  return { error: 'code', message: 'That code is not right' };
}

// ---------- photos ----------
function yrFolder_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('YEAR_FOLDER');
  if (id) return DriveApp.getFolderById(id);
  const mine = DriveApp.getFoldersByName('HQ year photos');
  while (mine.hasNext()) {
    const f = mine.next();
    if (f.getSharingAccess() === DriveApp.Access.PRIVATE && f.getEditors().length === 0 && f.getViewers().length === 0) { p.setProperty('YEAR_FOLDER', f.getId()); return f; }
  }
  const f = DriveApp.createFolder('HQ year photos'); // a new folder is yours only
  p.setProperty('YEAR_FOLDER', f.getId());
  return f;
}
function yrPhoto_(b) {
  const x = b.photo || {}, mime = String(x.mime || '');
  if (!/^image\/(jpeg|png|webp)$/.test(mime) || !x.base64 || String(x.base64).length > 6000000) return { error: 'bad-request', message: 'The photo could not be used' };
  const name = 'photo ' + Utilities.formatDate(new Date(), YR_TZ, 'yyyy-MM-dd HH.mm.ss') + '.jpg'; // never the dream's name
  return { ok: true, id: yrFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(String(x.base64)), mime, name)).getId() };
}
function yrPic_(b) {
  const id = String(b.id || ''), of = yrRows_().filter(r => r.kind === 'dream' && (r.data.photos || []).indexOf(id) > -1);
  if (!of.length) return { error: 'not-found' }; // only photos that belong to a dream
  if (of.every(r => r.data.secret)) { const c = yrCode_(b.code); if (c) return c.message === 'That code is not right' ? c : { error: 'not-found' }; }
  const f = DriveApp.getFileById(id), ps = f.getParents(), want = yrFolder_().getId();
  let ok = false; while (ps.hasNext()) if (ps.next().getId() === want) ok = true;
  if (!ok) return { error: 'not-found' };
  const blob = f.getBlob();
  return { ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

// ---------- the tab ----------
function yrSheet_() {
  const s = sh_('year');
  if (s.getLastRow() < 1) s.getRange(1, 1, 1, 4).setValues([YR_COLS]);
  return s;
}
function yrRows_() {
  const v = yrSheet_().getDataRange().getValues();
  return v.slice(1).map((r, i) => { let d = null; try { d = JSON.parse(r[2]); } catch (e) { d = null; } return { id: String(r[0]), kind: String(r[1]), data: d, row: i + 2 }; }).filter(r => r.id && r.data);
}
