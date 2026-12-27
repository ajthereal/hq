// vg-sync: saves the Nu Skin V&G pull (GitHub Actions script pull_vg.py, every 2 hours 08:00 to midnight WIB) in HQ.
// This file lives in the HQ repo as vg-sync.gs (a copy is kept in the nuskin-pull repo as apps-script/vg-sync.gs.txt).
// Volumes still go through the existing teamupdate action. This file adds one action, vgsync:
//   kind 'extras'  -> GPS score card, own PSV/GSV, next-title rules and legs, member flags, Building Bonus blocks,
//                     appended to a new tab "vgdaily" (one snapshot per day; a re-run the same day replaces that day's rows).
//   kind 'status'  -> a message in HQ Chat, Monitoring thread. A failed pull buzzes your phone. A good one buzzes once
//                     with what moved since the last run (push: true, changes: "Org +1,240 · Daniel +850"), else it is quiet.
//
// Paste steps (iPhone, no computer):
// 1. Open script.google.com, your HQ project. Open the file vg-sync (first time: tap + to add a new file (Script) named vg-sync).
// 2. Paste this whole file (vg-sync.gs from the HQ repo) in, replacing what is there, and save.
// 3. Only the first time, and only if apps-script doesn't already have it: in the file apps-script, find the line
//    if (b.token !== TOKEN) return json_({ error: 'token' });   and paste this line on a new line right below it. Save.
//    if (b.action === 'vgsync') { try { return json_(vgsync_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
// 4. Deploy > Manage deployments > edit (pencil) on the existing deployment > Version: New version > Deploy.
//    This keeps the same /exec link, so HQ and the GitHub secret HQ_URL don't change.
// Nothing to run by hand: the tab vgdaily is made on the first save.

const VG_TAB = 'vgdaily';
const VG_HEAD = ['date', 'type', 'scope', 'value', 'note'];
const VG_TITLES = ['Gold', 'Lapis', 'Ruby', 'Emerald', 'Diamond', 'Blue Diamond', 'Presidential Director'];
const VG_BLOCK_KEYS = ['block', 'of', 'pointsLeft', 'goal', 'gsv', 'flexLeft'];
const VG_MAX = 300;

function vgsync_(b) {
  if (!b || typeof b !== 'object') return { error: 'bad-request', message: 'No data' };
  if (b.kind === 'extras') {
    let v;
    try { v = vgCheckExtras_(b); } catch (e) { if (e instanceof VgBad_) return { error: 'bad-request', message: e.message }; throw e; }
    ss_(); // make sure the sheet exists before taking the lock
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try { return vgWriteExtras_(v); } finally { lock.releaseLock(); }
  }
  if (b.kind === 'status') return vgStatus_(b);
  return { error: 'bad-request', message: 'Unknown kind' };
}

// ---------- extras ----------
function VgBad_(m) { this.message = m; }
function vgFail_(m) { throw new VgBad_(m); }
function vgStr_(v, max, what, allowEmpty) {
  if (typeof v !== 'string') vgFail_(what + ' must be text');
  const s = v.replace(/\s+/g, ' ').trim();
  if (!s && !allowEmpty) vgFail_(what + ' is empty');
  if (s.length > max) vgFail_(what + ' is too long');
  return s;
}
function vgNum_(v, what) {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) > 1e12) vgFail_(what + ' must be a number');
  return v;
}
function vgArr_(v, what, max) {
  if (!Array.isArray(v)) vgFail_(what + ' must be a list');
  if (v.length > (max || VG_MAX)) vgFail_(what + ' has too many items');
  return v;
}
function vgObj_(v, what) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) vgFail_(what + ' must be an object');
  return v;
}
// Numbers as text with comma decimals, like the rest of HQ ("38306,55"). Whole counts stay whole ("4").
function vgFmt_(n, money) {
  if (n === null || n === undefined) return '';
  if (!money && Math.round(n) === n) return String(n);
  return n.toFixed(2).replace('.', ',');
}
// Text that starts with = would become a formula in the Sheet.
function vgCell_(s) { s = String(s); return s.charAt(0) === '=' ? "'" + s : s; }

// Checks the whole request first. Returns { asof, types, rows } or throws VgBad_.
function vgCheckExtras_(b) {
  const asof = String(b.asof || ''), period = String(b.period || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asof)) vgFail_('asof must be yyyy-mm-dd');
  if (!/^\d{4}-\d{2}$/.test(period)) vgFail_('period must be yyyy-mm');
  const rows = [], types = [];
  const add = (type, scope, value, note) => rows.push([asof, type, vgCell_(scope), vgCell_(value), vgCell_(note == null ? '' : note)]);

  if (b.gps != null) {
    vgArr_(b.gps, 'gps').forEach((g, i) => {
      vgObj_(g, 'gps item ' + (i + 1));
      const m = vgStr_(g.metric, 120, 'gps metric');
      const a = vgNum_(g.actual, 'gps actual'), y = vgNum_(g.yoy, 'gps yoy');
      add('gps', m, vgFmt_(a, /volume|sv\b/i.test(m)), y === null ? '' : vgFmt_(y, true) + '%');
    });
    types.push('gps');
  }
  if (b.own != null) {
    const keys = Object.keys(vgObj_(b.own, 'own'));
    if (keys.length > 40) vgFail_('own has too many items');
    keys.forEach(k => add('own', vgStr_(k, 60, 'own label'), vgFmt_(vgNum_(b.own[k], 'own ' + k), /(psv|gsv|sbv)$/i.test(k)), ''));
    types.push('own');
  }
  if (b.next != null) {
    const n = vgObj_(b.next, 'next');
    const t = n.title == null ? '' : vgStr_(n.title, 60, 'next title', true);
    if (t && VG_TITLES.indexOf(t) < 0) vgFail_('next title is not a known title');
    add('next', 'title', t, '');
    vgArr_(n.rules || [], 'next rules', 50).forEach((r, i) => add('next', 'rules', vgStr_(r, 500, 'next rule'), String(i + 1)));
    vgArr_(n.legs || [], 'next legs').forEach((l, i) => {
      vgObj_(l, 'next leg ' + (i + 1));
      add('next', 'leg:' + vgStr_(l.name, 120, 'leg name'), vgFmt_(vgNum_(l.gsv, 'leg gsv'), true),
        'ltsv:' + vgFmt_(vgNum_(l.ltsv, 'leg ltsv'), true));
    });
    types.push('next');
  }
  if (b.flags != null) {
    vgArr_(b.flags, 'flags').forEach((f, i) => {
      vgObj_(f, 'flags item ' + (i + 1));
      const fl = vgArr_(f.flags || [], 'flags of ' + (i + 1), 20).map(x => vgStr_(x, 20, 'flag'));
      add('flags', vgStr_(f.name, 120, 'flags name'), fl.join(','), f.title == null ? '' : vgStr_(f.title, 60, 'flags title', true));
    });
    types.push('flags');
  }
  if (b.blocks != null) {
    const bl = vgObj_(b.blocks, 'blocks');
    Object.keys(bl).forEach(k => { if (VG_BLOCK_KEYS.indexOf(k) < 0) vgFail_('blocks has an unknown field ' + String(k).slice(0, 20)); });
    VG_BLOCK_KEYS.forEach(k => add('blocks', k, vgFmt_(vgNum_(bl[k], 'blocks ' + k), k === 'gsv' || k === 'pointsLeft'), ''));
    types.push('blocks');
  }
  if (b.warnings != null) vgArr_(b.warnings, 'warnings', 20).forEach(w => vgStr_(w, 300, 'warning', true));
  if (rows.length > 2000) vgFail_('too many rows');
  return { asof: asof, types: types, rows: rows };
}

function vgWriteExtras_(v) {
  const t = sh_(VG_TAB);
  let vals = t.getLastRow() ? t.getDataRange().getValues() : [];
  if (!vals.length || !String(vals[0][0]).trim()) {
    t.getRange(1, 1, 1, VG_HEAD.length).setNumberFormat('@').setValues([VG_HEAD]);
    vals = [VG_HEAD];
  }
  const c = cols_(vals, VG_HEAD);
  if (Object.keys(c).some(k => c[k] < 0)) return { error: 'server', message: 'vgdaily needs the columns ' + VG_HEAD.join(', ') };
  // one snapshot per day: drop that day's rows of the types sent now (bottom up, one deleteRows per block of neighbours)
  const old = [];
  for (let r = 1; r < vals.length; r++) {
    if (day_(vals[r][c.date]) === v.asof && v.types.indexOf(String(vals[r][c.type])) > -1) old.push(r + 1);
  }
  for (let i = old.length - 1; i >= 0;) {
    let j = i;
    while (j > 0 && old[j - 1] === old[j] - 1) j--;
    t.deleteRows(old[j], i - j + 1);
    i = j - 1;
  }
  if (v.rows.length) {
    const ncol = vals[0].length;
    const out = v.rows.map(x => {
      const row = new Array(ncol).fill('');
      row[c.date] = x[0]; row[c.type] = x[1]; row[c.scope] = x[2]; row[c.value] = x[3]; row[c.note] = x[4];
      return row;
    });
    const g = t.getRange(t.getLastRow() + 1, 1, out.length, ncol);
    g.setNumberFormat('@'); g.setValues(out);
  }
  return { ok: true, rows: v.rows.length, replaced: old.length };
}

// ---------- status ----------
function vgStatus_(b) {
  if (typeof b.ok !== 'boolean') return { error: 'bad-request', message: 'ok must be true or false' };
  const txt = (s, max) => String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, max);
  let body = txt(b.reason, 1500) || (b.ok ? 'Done.' : 'No reason given.');
  const warns = Array.isArray(b.warnings) ? b.warnings.slice(0, 20).map(w => txt(w, 300)).filter(String) : [];
  if (warns.length) body += '\nWarnings: ' + warns.join(' | ');
  // What moved since the last run: one push with the summary as its title. No change = the usual quiet message.
  const changes = b.push === true && typeof b.changes === 'string' ? txt(b.changes.replace(/\s+/g, ' '), 300) : '';
  if (b.ok && changes) {
    const title = 'Nu Skin: ' + (changes.length > 110 ? changes.slice(0, 109).trim() + '\u2026' : changes);
    return { ok: true, pushed: hqChat('monitoring', title, changes + '\n\n' + body, '?go=chat:monitoring', true) };
  }
  const pushed = b.ok
    ? hqChat('monitoring', 'Nu Skin numbers updated', body, '?go=chat:monitoring', false)
    : hqChat('monitoring', 'Nu Skin pull failed', body, '?go=chat:monitoring', true);
  return { ok: true, pushed: pushed };
}
