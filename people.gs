// HQ People clean-up: merge doubles (and undo), link Nu Skin accounts and Group tree names to people, fix old merges.
// How to add it (iPhone, Safari, script.google.com, your HQ Apps Script project):
// 1. Tap + next to Files, choose Script, name it people (next to apps-script, crm, notify ...).
// 2. Paste this whole file in and save.
// 3. In apps-script, right under the line  if (b.token !== TOKEN) return json_({ error: 'token' });  add this one line:
//    if (b.action === 'people' && typeof pplAction_ === 'function') { try { return json_(pplAction_(b)); } catch (err) { return json_({ error: 'server', message: String(err) }); } }
//    (or paste the latest apps-script.gs from the repo, which already has it). Save.
// 4. Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy. The /exec link stays the same.
// No Sheet ID to fill in: it uses the same HQ Data Sheet as the rest (ss_). No setup run needed: new columns and tabs
// (links, mergelog, notdupes) are made the first time they are used.
//
// POST {token, action:'people', op, ...}. Ops: merge, unmerge, notdupe, repair, suggest, link, suggestTree.
// Every op takes the script lock, keeps a safety copy of each tab it changes (backup_) and writes only the cells it changes.
// Answers {ok:true, ...} or {error, message}.

const PPL_TZ = 'Asia/Jakarta';
const PPL_COLS = ['officialName', 'nuskinId', 'aliases', 'address', 'city', 'mergedInto', 'customerSince', 'vipTier', 'aroStatus', 'aroNext', 'clientId'];
const PPL_HEAD = {
  links: ['id', 'date', 'system', 'externalId', 'externalName', 'phone', 'personId', 'status', 'reason', 'score', 'decided', 'by', 'data'],
  mergelog: ['id', 'date', 'keptId', 'mergedId', 'keptName', 'mergedName', 'by', 'changes', 'undone'],
  notdupes: ['a', 'b', 'date'],
  stagelog: ['date', 'personId', 'name', 'from', 'to', 'reason', 'via']
};
// Tabs and columns that point at a person id. A merge or repair moves these from the merged id to the kept id.
const PPL_REFS = [['touchlog', 'pid'], ['purchases', 'pid'], ['listmembers', 'pid'], ['stagelog', 'personId'], ['encounters', 'pid'], ['links', 'personId'], ['treenodes', 'hq']];

/*PPL-LOGIC-START*/
// Pure logic (no Sheet calls), tested in node by tests/people.test.js.
var PPL_TITLES = ['kak', 'ka', 'ko', 'koh', 'ci', 'cik', 'cece', 'pak', 'bu', 'ibu', 'bpk', 'mr', 'mrs', 'ms', 'dr'];
var PPL_MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function pplS_(v) { return String(v == null ? '' : v).trim(); }
// Name for matching: lower case, "Surname, Given" -> "Given Surname", no dots or commas, titles (kak, ko, bu, pak ...) taken off the front.
function pplNorm_(v) {
  var s = pplS_(v).toLowerCase();
  var c = s.split(',');
  if (c.length === 2 && c[0].trim() && c[1].trim()) s = c[1] + ' ' + c[0];
  s = s.replace(/[.,;:()"'`_\-\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  var w = s ? s.split(' ') : [];
  while (w.length > 1 && PPL_TITLES.indexOf(w[0]) > -1) w.shift();
  return w.join(' ');
}
function pplSorted_(v) { var n = pplNorm_(v); return n ? n.split(' ').sort().join(' ') : ''; }
function pplLev_(a, b) {
  if (a === b) return 0;
  var m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++) {
    cur = [i];
    for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
// 0..1 on already normalised strings.
function pplSimRaw_(a, b) { var L = Math.max(a.length, b.length); return L ? 1 - pplLev_(a, b) / L : 0; }
// 0..1, names normalised and their words sorted (so "Tan Rina" and "Rina Tan" are the same).
function pplSim_(a, b) { return pplSimRaw_(pplSorted_(a), pplSorted_(b)); }
// Same phone rule as phone_() in apps-script.gs.
function pplPhone_(v) {
  var d = pplS_(v).replace(/\D/g, '');
  if (d.length === 8) return '65' + d;
  if (d.indexOf('620') === 0) return '62' + d.slice(3);
  if (d.charAt(0) === '0') return '62' + d.slice(1);
  if (d.charAt(0) === '8') return '62' + d;
  return d;
}
// yyyy-mm-dd from yyyy-mm-dd or the "Tue Oct 13 2026 00:00:00 GMT+0700" text of a real date cell; '' otherwise.
function pplDate_(v) {
  var s = pplS_(v), m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = /^(?:[A-Za-z]{3},? )?([A-Za-z]{3}) (\d{1,2}),? (\d{4})/.exec(s);
  if (m) { var i = PPL_MON.indexOf(m[1].toLowerCase()); if (i > -1) return m[3] + '-' + ('0' + (i + 1)).slice(-2) + '-' + ('0' + m[2]).slice(-2); }
  return '';
}
function pplSplit_(v) { return pplS_(v).split(/[;,]/).map(function (x) { return x.trim(); }).filter(Boolean); }
// Union of lists, first spelling wins, case-insensitive; drop = names to leave out.
function pplUnion_(lists, drop) {
  var seen = {}, out = [];
  (drop || []).forEach(function (d) { seen[pplS_(d).toLowerCase()] = 1; });
  lists.forEach(function (l) { l.forEach(function (x) { var k = pplS_(x).toLowerCase(); if (!k || seen[k]) return; seen[k] = 1; out.push(pplS_(x)); }); });
  return out;
}
// What a merge writes. keep and merge are people rows (objects of text); pick = {field:'keep'|'merge'}.
// Returns {keep:{field:new value}, merged:{field:new value}} with only the cells that change. id never changes.
function pplMergePlan_(keep, merge, pick) {
  pick = pick || {};
  var out = {}, kname = pplS_(keep.name), mname = pplS_(merge.name);
  var name = pick.name === 'merge' && mname ? mname : (kname || mname), other = name === kname ? mname : kname;
  if (name !== kname) out.name = name;
  var special = { id: 1, name: 1, notes: 1, tags: 1, aliases: 1, lastContact: 1, lastOrder: 1, added: 1, mergedInto: 1 };
  var keys = {};
  Object.keys(keep).concat(Object.keys(merge)).forEach(function (k) { if (k && !special[k]) keys[k] = 1; });
  Object.keys(keys).forEach(function (k) {
    var a = pplS_(keep[k]), b = pplS_(merge[k]);
    if (!b || a === b) return;
    if (!a) { out[k] = b; return; }
    if (pick[k] === 'merge') out[k] = b;
  });
  if (out.stage === 'Merged') delete out.stage;
  var kn = pplS_(keep.notes), mn = pplS_(merge.notes);
  if (mn && kn.indexOf(mn) < 0) out.notes = kn ? kn + ' · from ' + (mname || 'the other entry') + ': ' + mn : mn;
  var tags = pplUnion_([pplSplit_(keep.tags), pplSplit_(merge.tags)]).join('; ');
  if (tags !== pplS_(keep.tags) && pplSplit_(merge.tags).length) out.tags = tags;
  var al = pplUnion_([pplSplit_(keep.aliases), pplSplit_(merge.aliases), other ? [other] : []], [name]).join('; ');
  if (al !== pplS_(keep.aliases)) out.aliases = al;
  ['lastContact', 'lastOrder'].forEach(function (k) {
    var a = pplDate_(keep[k]), b = pplDate_(merge[k]);
    if (b && (!a || b > a)) out[k] = b; else if (!a && !b && !pplS_(keep[k]) && pplS_(merge[k])) out[k] = pplS_(merge[k]);
  });
  var ad = pplDate_(keep.added), bd = pplDate_(merge.added);
  if (bd && (!ad || bd < ad)) out.added = bd;
  return { keep: out, merged: { stage: 'Merged', mergedInto: pplS_(keep.id) } };
}
function pplLive_(r) { return !!r && pplS_(r.id) !== '' && pplS_(r.stage) !== 'Merged'; }
// Names a person goes by: name, aliases, official name.
function pplNames_(r) { return [r.name].concat(pplSplit_(r.aliases)).concat([r.officialName]).map(pplS_).filter(Boolean); }
// Match index over live people, built once per request.
function pplIndex_(people) {
  var live = (people || []).filter(pplLive_), byPhone = {}, byName = {}, sim = [];
  live.forEach(function (p) {
    var ph = pplPhone_(p.phone); if (ph.length >= 9) (byPhone[ph] = byPhone[ph] || []).push(p);
    var seen = {};
    pplNames_(p).forEach(function (n) {
      var k = pplNorm_(n); if (!k || seen[k]) return; seen[k] = 1;
      (byName[k] = byName[k] || []).push(p);
      var so = pplSorted_(n); if (so.indexOf(' ') > 0) sim.push({ p: p, s: so });
    });
  });
  return { byPhone: byPhone, byName: byName, sim: sim };
}
function pplUniq_(list) { var seen = {}, out = []; list.forEach(function (p) { var k = pplS_(p.id); if (!seen[k]) { seen[k] = 1; out.push(p); } }); return out; }
// Best live person for an outside record {externalName, phone}. Returns {personId, score, reason}.
// 3 Same phone, 2 Same name (name, alias or official name), 1 Similar name (>= 0.88, two words or more). Ties: 'Could be several people', no person.
function pplMatch_(item, people, idx) {
  idx = idx || pplIndex_(people);
  var none = { personId: '', score: 0, reason: '' }, several = function (s) { return { personId: '', score: s, reason: 'Could be several people' }; };
  var nm = pplNorm_(item.externalName), ph = pplPhone_(item.phone);
  var byName = nm ? pplUniq_(idx.byName[nm] || []) : [];
  if (ph.length >= 9 && idx.byPhone[ph]) {
    var a = pplUniq_(idx.byPhone[ph]);
    if (a.length === 1) return { personId: pplS_(a[0].id), score: 3, reason: 'Same phone' };
    var both = a.filter(function (p) { return byName.indexOf(p) > -1; });
    if (both.length === 1) return { personId: pplS_(both[0].id), score: 3, reason: 'Same phone' };
    return several(3);
  }
  if (byName.length === 1) return { personId: pplS_(byName[0].id), score: 2, reason: 'Same name' };
  if (byName.length > 1) return several(2);
  var so = pplSorted_(item.externalName);
  if (so.indexOf(' ') < 0) return none;
  var best = {}, L = so.length;
  idx.sim.forEach(function (x) {
    if (Math.abs(x.s.length - L) > Math.ceil(0.12 * Math.max(x.s.length, L))) return;
    var v = pplSimRaw_(so, x.s), k = pplS_(x.p.id);
    if (v >= 0.88 && (!best[k] || v > best[k].v)) best[k] = { p: x.p, v: v };
  });
  var c = Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.v - a.v; });
  if (!c.length) return none;
  // Several close spellings: only a clear winner (0.02 ahead) counts.
  if (c.length > 1 && c[0].v - c[1].v < 0.02) return several(1);
  return { personId: pplS_(c[0].p.id), score: 1, reason: 'Similar name' };
}
// Id a Merged row was merged into: mergedInto, else "merged into <id>" in its notes.
function pplPointer_(r, byId) {
  var m = pplS_(r.mergedInto); if (m) return m;
  var re = /merged into\s+([^\s,;()]+)/ig, x, notes = pplS_(r.notes);
  while ((x = re.exec(notes))) { var id = x[1].replace(/[.:;,!]+$/, ''); if (byId[id]) return id; }
  var p = /merged into[^()]*\(([^)\s]+)\)/i.exec(notes); if (p && byId[p[1]]) return p[1];
  return '';
}
// Follows merges to a live row. byId: id -> row. Returns the live id or ''.
function pplTarget_(r, byId) {
  var seen = {}, cur = r, n = 0;
  while (cur && n++ < 20) {
    var id = pplS_(cur.id); if (seen[id]) return ''; seen[id] = 1;
    var nx = pplPointer_(cur, byId); if (!nx || !byId[nx]) return '';
    cur = byId[nx];
    if (pplLive_(cur)) return pplS_(cur.id);
  }
  return '';
}
// Stable fingerprint of a history row (to find it again on undo): its key cells, else all its other cells.
var PPL_FPKEY = { touchlog: ['id'], purchases: ['id'], encounters: ['id'], links: ['id'], listmembers: ['lid'], treenodes: ['snap', 'id'] };
function pplFp_(tab, head, row, col) {
  var keys = PPL_FPKEY[tab], ok = keys && keys.every(function (k) { var i = head.indexOf(k); return i > -1 && pplS_(row[i]) !== ''; });
  if (ok) return keys.map(function (k) { return pplS_(row[head.indexOf(k)]); }).join('|');
  var s = row.map(function (v, i) { return i === col ? '' : pplS_(v); }).join('\u0001'), h = 2166136261;
  for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return '#' + (h >>> 0).toString(36);
}
// Official name to an everyday name: "TAN, RINA" -> "Rina Tan".
function pplNiceName_(v) {
  var s = pplS_(v), c = s.split(',');
  if (c.length === 2 && c[0].trim() && c[1].trim()) s = c[1].trim() + ' ' + c[0].trim();
  return s.replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s\-'])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
}
function pplSlug_(name, taken) {
  var base = pplS_(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'person', id = base, n = 2;
  while (taken[id]) id = base + '-' + (n++);
  return id;
}
/*PPL-LOGIC-END*/

// ---- Sheet side ----

function pplToday_() { return Utilities.formatDate(new Date(), PPL_TZ, 'yyyy-MM-dd'); }
function pplNow_() { return Utilities.formatDate(new Date(), PPL_TZ, 'yyyy-MM-dd HH:mm'); }
function pplUid_(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

// One tab in memory: read once, change cells, flush only the changed cells (in short runs per column).
// make = create the tab if it is missing; head = header to write into an empty tab.
function pplTab_(T, name, make) {
  if (T[name]) return T[name];
  const sp = ss_();
  let s = sp.getSheetByName(name);
  if (!s && !make) return (T[name] = null);
  if (!s) s = sp.insertSheet(name);
  let vals = s.getLastRow() ? s.getDataRange().getValues() : [];
  if (!vals.length || !vals[0].some(x => String(x).trim())) {
    const h = PPL_HEAD[name] || ['id'];
    s.getRange(1, 1, 1, h.length).setNumberFormat('@').setValues([h]);
    vals = [h.slice()];
  }
  const t = { name: name, s: s, vals: vals, h: vals[0].map(x => String(x).trim()), dirty: {}, adds: [], backed: false };
  t.col = function (k) { // 0-based; appends the header if missing (never moves columns)
    let i = t.h.indexOf(k);
    if (i > -1) return i;
    i = t.h.length;
    t.s.getRange(1, i + 1).setNumberFormat('@').setValue(k);
    t.h.push(k); t.vals[0][i] = k;
    for (let r = 1; r < t.vals.length; r++) t.vals[r][i] = '';
    return i;
  };
  t.get = (r, k) => { const i = t.h.indexOf(k); return i < 0 ? '' : String(t.vals[r][i] == null ? '' : t.vals[r][i]); };
  t.set = (r, k, v) => { const i = t.col(k); t.vals[r][i] = String(v == null ? '' : v); t.dirty[r + ',' + i] = 1; };
  t.obj = r => { const o = {}; t.h.forEach((k, i) => { if (k) o[k] = String(t.vals[r][i] == null ? '' : t.vals[r][i]); }); return o; };
  t.find = (k, v) => { const i = t.h.indexOf(k); if (i < 0) return -1; for (let r = 1; r < t.vals.length; r++) if (String(t.vals[r][i]) === String(v)) return r; return -1; };
  t.add = o => { Object.keys(o).forEach(k => t.col(k)); t.adds.push(o); };
  return (T[name] = t);
}
function pplBackup_(t) { if (!t.backed) { t.backed = true; try { backup_(t.name); } catch (err) { console.error('backup ' + t.name + ': ' + err); } } }
function pplFlush_(T) {
  Object.keys(T).forEach(n => {
    const t = T[n]; if (!t) return;
    const keys = Object.keys(t.dirty);
    if (!keys.length && !t.adds.length) return;
    pplBackup_(t);
    const byCol = {};
    keys.forEach(k => { const p = k.split(','); (byCol[p[1]] = byCol[p[1]] || []).push(+p[0]); });
    Object.keys(byCol).forEach(c => {
      const rows = byCol[c].sort((a, b) => a - b), ci = +c;
      // A run may bridge up to 20 unchanged text cells (written back as they were read, under the same lock).
      let a = rows[0], b = rows[0];
      const put = () => {
        const out = []; for (let r = a; r <= b; r++) out.push([t.vals[r][ci] == null ? '' : t.vals[r][ci]]);
        t.s.getRange(a + 1, ci + 1, out.length, 1).setNumberFormat('@').setValues(out);
      };
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        let bridge = r - b <= 21;
        for (let x = b + 1; bridge && x < r; x++) if (typeof t.vals[x][ci] !== 'string') bridge = false;
        if (bridge) b = r; else { put(); a = b = r; }
      }
      put();
    });
    if (t.adds.length) {
      const out = t.adds.map(o => t.h.map(k => (o[k] == null ? '' : String(o[k]))));
      const g = t.s.getRange(t.s.getLastRow() + 1, 1, out.length, t.h.length);
      g.setNumberFormat('@'); g.setValues(out);
      out.forEach(r => t.vals.push(r));
    }
    t.dirty = {}; t.adds = [];
  });
  SpreadsheetApp.flush();
}
function pplPeople_(T) { const P = pplTab_(T, 'people', true); PPL_COLS.forEach(k => P.col(k)); return P; }
function pplRows_(t) { const out = []; if (!t) return out; for (let r = 1; r < t.vals.length; r++) { const o = t.obj(r); o._r = r; out.push(o); } return out; }
function pplCfg_(key) {
  const s = ss_().getSheetByName('crmcfg'); if (!s || s.getLastRow() < 2) return '';
  const v = s.getDataRange().getValues(), h = v[0].map(x => String(x).trim()), k = h.indexOf('key'), c = h.indexOf('value');
  if (k < 0 || c < 0) return '';
  for (let r = 1; r < v.length; r++) if (String(v[r][k]).trim() === key) return String(v[r][c]).trim();
  return '';
}

// Moves every history row from fromId to toId. ch collects the changes for mergelog; moved and left count them.
function pplRepoint_(T, fromId, toId, ch, moved, left) {
  PPL_REFS.forEach(ref => {
    const t = pplTab_(T, ref[0], false); if (!t) return;
    const ci = t.h.indexOf(ref[1]); if (ci < 0) return;
    const li = ref[0] === 'listmembers' ? t.h.indexOf('lid') : -1, have = {};
    if (li > -1) for (let r = 1; r < t.vals.length; r++) if (String(t.vals[r][ci]) === toId) have[String(t.vals[r][li])] = 1;
    for (let r = 1; r < t.vals.length; r++) {
      if (String(t.vals[r][ci]) !== fromId) continue;
      if (li > -1) {
        const lid = String(t.vals[r][li]);
        if (have[lid]) { left.push({ tab: ref[0], lid: lid, row: r + 1 }); continue; }
        have[lid] = 1;
      }
      const fp = pplFp_(ref[0], t.h, t.vals[r], ci);
      t.set(r, ref[1], toId);
      ch.r.push([ref[0], ref[1], fp, fromId, toId]);
      moved[ref[0]] = (moved[ref[0]] || 0) + 1;
    }
  });
}
function pplLog_(T, line) { pplTab_(T, 'stagelog', true).add(line); }
function pplMergeLog_(T, keep, merged, by, ch) {
  const id = pplUid_('m'), txt = JSON.stringify(ch);
  if (txt.length > 49000) throw new Error('This merge changes too many rows to record for undo (' + ch.r.length + ' rows). Nothing was written.');
  pplTab_(T, 'mergelog', true).add({ id: id, date: pplNow_(), keptId: keep.id, mergedId: merged.id, keptName: keep.name, mergedName: merged.name, by: by, changes: txt, undone: '' });
  return id;
}

// ---- ops ----

function pplMerge_(b, T) {
  const keepId = String(b.keepId || '').trim(), mergeId = String(b.mergeId || '').trim();
  if (!keepId || !mergeId) return { error: 'bad-request', message: 'Pick both people first.' };
  if (keepId === mergeId) return { error: 'bad-request', message: 'That is the same entry twice.' };
  const P = pplPeople_(T), kr = P.find('id', keepId), mr = P.find('id', mergeId);
  if (kr < 0 || mr < 0) return { error: 'not-found', message: (kr < 0 ? 'The person to keep' : 'The other entry') + ' is not in the people tab any more. Refresh and try again.' };
  const keep = P.obj(kr), merge = P.obj(mr);
  if (!pplLive_(keep)) return { error: 'bad-request', message: (keep.name || keepId) + ' was merged already, so it cannot be the one that stays.' };
  if (merge.stage === 'Merged') {
    const byId = {}; pplRows_(P).forEach(o => { if (o.id) byId[o.id] = o; });
    if (pplTarget_(merge, byId)) return { error: 'bad-request', message: (merge.name || mergeId) + ' is already merged into someone. Use Fix them on the Clean up page instead.' };
  }
  const plan = pplMergePlan_(keep, merge, b.pick || {}), ch = { p: [], r: [] }, moved = {}, left = [];
  Object.keys(plan.keep).forEach(k => { const o = P.get(kr, k); if (o === plan.keep[k]) return; P.set(kr, k, plan.keep[k]); ch.p.push([keepId, k, o, plan.keep[k]]); });
  Object.keys(plan.merged).forEach(k => { const o = P.get(mr, k); if (o === plan.merged[k]) return; P.set(mr, k, plan.merged[k]); ch.p.push([mergeId, k, o, plan.merged[k]]); });
  pplRepoint_(T, mergeId, keepId, ch, moved, left);
  if (merge.stage !== 'Merged') pplLog_(T, { date: pplToday_(), personId: mergeId, name: merge.name, from: merge.stage, to: 'Merged', reason: 'merged into ' + keepId, via: 'merge' });
  ch.left = left;
  const name = plan.keep.name || keep.name;
  const mid = pplMergeLog_(T, { id: keepId, name: name }, { id: mergeId, name: merge.name }, String(b.by || 'hq'), ch);
  pplFlush_(T);
  return { ok: true, mergeLogId: mid, keptId: keepId, mergedId: mergeId, name: name, people: ch.p.length, moved: moved, left: left };
}

function pplUnmerge_(b, T) {
  const L = pplTab_(T, 'mergelog', false), r = L ? L.find('id', String(b.mergeLogId || '')) : -1;
  if (r < 0) return { error: 'not-found', message: 'That merge is not in the mergelog tab.' };
  if (L.get(r, 'undone')) return { error: 'done', message: 'This merge was undone already, on ' + L.get(r, 'undone') + '.' };
  let ch; try { ch = JSON.parse(L.get(r, 'changes') || '{}'); } catch (err) { return { error: 'bad-log', message: 'The record of this merge cannot be read, so it cannot be undone here.' }; }
  const P = pplPeople_(T), changed = [], restored = { people: 0 };
  let fromStage = '', mergedId = L.get(r, 'mergedId'), keptId = L.get(r, 'keptId'), notFound = 0;
  (ch.p || []).forEach(x => {
    const pr = P.find('id', x[0]);
    if (pr < 0) { changed.push({ id: x[0], field: x[1], now: '(person gone)' }); return; }
    const cur = P.get(pr, x[1]);
    if (cur !== x[3]) { changed.push({ id: x[0], field: x[1], now: cur }); return; }
    P.set(pr, x[1], x[2]); restored.people++;
    if (x[0] === mergedId && x[1] === 'stage') fromStage = x[2];
  });
  const used = {};
  (ch.r || []).forEach(x => {
    const t = pplTab_(T, x[0], false), ci = t ? t.h.indexOf(x[1]) : -1;
    if (ci < 0) { notFound++; return; }
    for (let i = 1; i < t.vals.length; i++) {
      const k = x[0] + ':' + i;
      if (used[k] || String(t.vals[i][ci]) !== x[4] || pplFp_(x[0], t.h, t.vals[i], ci) !== x[2]) continue;
      used[k] = 1; t.set(i, x[1], x[3]); restored[x[0]] = (restored[x[0]] || 0) + 1; return;
    }
    notFound++;
  });
  if (fromStage) {
    const pr = P.find('id', mergedId);
    pplLog_(T, { date: pplToday_(), personId: mergedId, name: pr > -1 ? P.get(pr, 'name') : L.get(r, 'mergedName'), from: 'Merged', to: fromStage, reason: 'undo merge into ' + keptId, via: 'undo merge' });
  }
  L.set(r, 'undone', pplToday_());
  pplFlush_(T);
  return { ok: true, mergeLogId: L.get(r, 'id'), restored: restored, changedSince: changed, notFound: notFound };
}

function pplNotDupe_(b, T) {
  const x = [String(b.a || '').trim(), String(b.b || '').trim()].sort();
  if (!x[0] || !x[1] || x[0] === x[1]) return { error: 'bad-request', message: 'Pick two different people.' };
  const t = pplTab_(T, 'notdupes', true);
  for (let r = 1; r < t.vals.length; r++) if (t.get(r, 'a') === x[0] && t.get(r, 'b') === x[1]) return { ok: true, added: false };
  t.add({ a: x[0], b: x[1], date: pplToday_() });
  pplFlush_(T);
  return { ok: true, added: true };
}

function pplRepair_(b, T) {
  const P = pplPeople_(T), rows = pplRows_(P), byId = {};
  rows.forEach(o => { if (o.id) byId[o.id] = o; });
  const moved = {}, left = [], unresolved = [];
  let fixed = 0;
  rows.filter(o => o.stage === 'Merged' && o.id).forEach(o => {
    const to = pplTarget_(o, byId);
    if (!to) { unresolved.push({ id: o.id, name: o.name }); return; }
    const ch = { p: [], r: [] }, lf = [];
    if (!String(o.mergedInto || '').trim()) { P.set(o._r, 'mergedInto', to); ch.p.push([o.id, 'mergedInto', '', to]); }
    pplRepoint_(T, o.id, to, ch, moved, lf);
    lf.forEach(x => left.push(Object.assign({ id: o.id }, x)));
    if (!ch.p.length && !ch.r.length) return;
    ch.left = lf;
    pplMergeLog_(T, { id: to, name: byId[to].name }, { id: o.id, name: o.name }, 'repair', ch);
    fixed++;
  });
  pplFlush_(T);
  return { ok: true, fixed: fixed, moved: moved, unresolved: unresolved, left: left };
}

function pplLinkRow_(L, r) { return { id: L.get(r, 'id'), system: L.get(r, 'system'), externalId: L.get(r, 'externalId'), externalName: L.get(r, 'externalName'), phone: L.get(r, 'phone'), personId: L.get(r, 'personId'), status: L.get(r, 'status'), reason: L.get(r, 'reason'), score: L.get(r, 'score'), decided: L.get(r, 'decided') }; }
// Group tree: the newest group snapshot's rows for this node id get hq = personId where hq is blank.
function pplTreeHq_(T, nodeId, personId) {
  const t = pplTab_(T, 'treenodes', false); if (!t) return 0;
  const si = t.h.indexOf('snap'), ti = t.h.indexOf('tree'), ii = t.h.indexOf('id');
  if (si < 0 || ti < 0 || ii < 0) return 0;
  let last = '';
  for (let r = 1; r < t.vals.length; r++) if (String(t.vals[r][ti]) === 'group' && String(t.vals[r][si]) > last) last = String(t.vals[r][si]);
  let n = 0;
  for (let r = 1; r < t.vals.length; r++) {
    if (String(t.vals[r][ti]) !== 'group' || String(t.vals[r][si]) !== last || String(t.vals[r][ii]) !== nodeId || t.get(r, 'hq')) continue;
    t.set(r, 'hq', personId); n++;
  }
  return n;
}
// The 'same' decision on one links row (r). Caller flushes.
function pplLinkSame_(T, L, r, personId) {
  const P = pplPeople_(T), pr = P.find('id', personId);
  if (pr < 0 || !pplLive_(P.obj(pr))) return { error: 'not-found', message: 'That person is not in People any more (or was merged). Pick someone else.' };
  const sys = L.get(r, 'system');
  L.set(r, 'status', 'confirmed'); L.set(r, 'personId', personId); L.set(r, 'decided', pplNow_()); L.set(r, 'by', 'hq');
  if (!P.get(pr, 'officialName') && L.get(r, 'externalName')) P.set(pr, 'officialName', L.get(r, 'externalName'));
  if (sys === 'vg' && !P.get(pr, 'nuskinId') && L.get(r, 'externalId')) P.set(pr, 'nuskinId', L.get(r, 'externalId'));
  if (sys === 'tree') pplTreeHq_(T, L.get(r, 'externalId'), personId);
  return { ok: true, personId: personId, name: P.get(pr, 'name') };
}

function pplSuggestIn_(system, items, T) {
  system = String(system || '').trim();
  if (!system) return { error: 'bad-request', message: 'Say which system the names come from.' };
  if (!Array.isArray(items)) return { error: 'bad-request', message: 'No names were sent.' };
  const L = pplTab_(T, 'links', true), P = pplPeople_(T), people = pplRows_(P), idx = pplIndex_(people), at = {};
  for (let r = 1; r < L.vals.length; r++) at[L.get(r, 'system') + '|' + L.get(r, 'externalId')] = r;
  const auto = pplCfg_('autoLinkPhone') === '1', linked = {};
  let suggested = 0, confirmed = 0;
  const fresh = [], got = {};
  items.forEach(it => {
    const ext = String(it && it.externalId != null ? it.externalId : '').trim(); if (!ext) return;
    const data = JSON.stringify(Object.assign({}, it.data || {}, it.email ? { email: it.email } : {}, it.birthday ? { birthday: it.birthday } : {}, it.address ? { address: it.address } : {}));
    const r = at[system + '|' + ext];
    if (r != null) {
      const st = L.get(r, 'status');
      if (st === 'confirmed' || st === 'new') { linked[ext] = L.get(r, 'personId'); return; }
      if (st === 'suggested') {
        const nm = String(it.externalName || ''), ph = String(it.phone || '');
        if (nm && L.get(r, 'externalName') !== nm) L.set(r, 'externalName', nm);
        if (ph && L.get(r, 'phone') !== ph) L.set(r, 'phone', ph);
        if (data !== '{}' && L.get(r, 'data') !== data) L.set(r, 'data', data);
      }
      return;
    }
    if (got[ext]) return;
    got[ext] = 1;
    const m = pplMatch_({ externalName: it.externalName, phone: it.phone }, people, idx);
    fresh.push({ ext: ext, m: m });
    L.add({ id: pplUid_('k'), date: pplToday_(), system: system, externalId: ext, externalName: String(it.externalName || ''), phone: String(it.phone || ''), personId: m.personId, status: 'suggested', reason: m.reason, score: m.score ? String(m.score) : '', decided: '', by: '', data: data === '{}' ? '' : data });
    suggested++;
  });
  pplFlush_(T);
  if (auto) {
    fresh.forEach(f => {
      if (f.m.reason !== 'Same phone' || !f.m.personId) return;
      for (let i = L.vals.length - 1; i >= 1; i--) {
        if (L.get(i, 'system') === system && L.get(i, 'externalId') === f.ext && L.get(i, 'status') === 'suggested') {
          const res = pplLinkSame_(T, L, i, f.m.personId);
          if (res.ok) { confirmed++; suggested--; linked[f.ext] = f.m.personId; }
          break;
        }
      }
    });
    pplFlush_(T);
  }
  return { ok: true, linked: linked, suggested: suggested, confirmed: confirmed };
}

function pplLink_(b, T) {
  const L = pplTab_(T, 'links', false), r = L ? L.find('id', String(b.linkId || '')) : -1;
  if (r < 0) return { error: 'not-found', message: 'That link is not in the links tab any more. Refresh and try again.' };
  const d = String(b.decision || ''), st = L.get(r, 'status');
  if (d === 'same') {
    const pid = String(b.personId || L.get(r, 'personId') || '').trim();
    if (!pid) return { error: 'bad-request', message: 'Pick who this is first.' };
    const res = pplLinkSame_(T, L, r, pid); if (res.error) return res;
    pplFlush_(T);
    return { ok: true, link: pplLinkRow_(L, r), personId: pid, name: res.name };
  }
  if (d === 'new') {
    if (st === 'confirmed' || st === 'new') return { error: 'bad-request', message: 'This one is linked to someone already.' };
    const P = pplPeople_(T), taken = {};
    for (let i = 1; i < P.vals.length; i++) taken[P.get(i, 'id')] = 1;
    const sys = L.get(r, 'system'), off = L.get(r, 'externalName'), name = pplNiceName_(off) || 'No name';
    let data = {}; try { data = JSON.parse(L.get(r, 'data') || '{}') || {}; } catch (err) { data = {}; }
    const id = pplSlug_(name, taken), stage = String(data.stage || (sys === 'vg' ? 'Customer' : 'Namelist'));
    const row = { id: id, name: name, stage: stage, phone: L.get(r, 'phone'), email: String(data.email || ''), added: pplToday_(), officialName: off, source: sys === 'vg' ? 'Nu Skin' : 'Group tree' };
    if (sys === 'vg') row.nuskinId = L.get(r, 'externalId');
    P.add(row);
    pplLog_(T, { date: pplToday_(), personId: id, name: name, from: '', to: stage, reason: '', via: 'link' });
    L.set(r, 'status', 'new'); L.set(r, 'personId', id); L.set(r, 'decided', pplNow_()); L.set(r, 'by', 'hq');
    if (sys === 'tree') pplTreeHq_(T, L.get(r, 'externalId'), id);
    pplFlush_(T);
    return { ok: true, link: pplLinkRow_(L, r), personId: id, created: { id: id, name: name, stage: stage } };
  }
  if (d === 'notmine') {
    L.set(r, 'status', 'notmine'); L.set(r, 'decided', pplNow_()); L.set(r, 'by', 'hq');
    pplFlush_(T);
    return { ok: true, link: pplLinkRow_(L, r) };
  }
  if (d === 'undo') {
    if (st === 'new') return { error: 'bad-request', message: 'A new person was made from this one. Merge or edit them in People instead.' };
    if (st !== 'confirmed' && st !== 'notmine') return { error: 'bad-request', message: 'There is nothing to undo here.' };
    L.set(r, 'status', 'suggested'); L.set(r, 'decided', ''); L.set(r, 'by', '');
    pplFlush_(T);
    return { ok: true, link: pplLinkRow_(L, r) };
  }
  return { error: 'bad-request', message: 'Unknown choice: ' + d + '.' };
}

function pplSuggestTree_(b, T) {
  const t = pplTab_(T, 'treenodes', false);
  if (!t || t.vals.length < 2) return { error: 'no-tree', message: 'There is no Group tree in the Sheet yet. Import the genealogy first.' };
  const si = t.h.indexOf('snap'), ti = t.h.indexOf('tree'), ii = t.h.indexOf('id'), ni = t.h.indexOf('name'), hi = t.h.indexOf('hq');
  if (si < 0 || ti < 0 || ii < 0) return { error: 'no-tree', message: 'The treenodes tab is missing its snap, tree or id column.' };
  let last = '';
  for (let r = 1; r < t.vals.length; r++) if (String(t.vals[r][ti]) === 'group' && String(t.vals[r][si]) > last) last = String(t.vals[r][si]);
  if (!last) return { error: 'no-tree', message: 'There is no Group tree in the Sheet yet. Import the genealogy first.' };
  const items = [], seen = {};
  for (let r = 1; r < t.vals.length; r++) {
    const v = t.vals[r];
    if (String(v[ti]) !== 'group' || String(v[si]) !== last || (hi > -1 && String(v[hi]).trim())) continue;
    const id = String(v[ii]).trim(); if (!id || seen[id]) continue; seen[id] = 1;
    items.push({ externalId: id, externalName: ni > -1 ? String(v[ni]).replace(/\s*\(LT\)\s*/i, ' ').trim() : '', data: { snap: last } });
  }
  const res = pplSuggestIn_('tree', items, T);
  if (res.ok) res.nodes = items.length;
  return res;
}

// Entry point from doPost (apps-script.gs). The caller has checked the token.
function pplAction_(b) {
  const ops = {
    merge: pplMerge_, unmerge: pplUnmerge_, notdupe: pplNotDupe_, repair: pplRepair_,
    suggest: (x, T) => pplSuggestIn_(x.system, x.items, T), link: pplLink_, suggestTree: pplSuggestTree_
  };
  const fn = ops[String(b.op || '')];
  if (!fn) return { error: 'bad-op', message: 'Unknown people action: ' + String(b.op || '(none)') + '.' };
  ss_(); // make sure the sheet exists before taking the lock
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { return fn(b, {}); } finally { lock.releaseLock(); }
}
