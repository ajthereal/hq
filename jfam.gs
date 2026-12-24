// JFam: the family app's door into HQ Data. It only ever touches the tab "jflog".
// 1. In your Apps Script project open the file jfam (or add a new one with that name), paste this whole file in and save.
// 2. In apps-script, in doGet, paste this line right under its "try {" line:
//      if (typeof jfGet_ === 'function') { const j = jfGet_(e); if (j) return json_(j); }
// 3. In apps-script, in doPost, paste this line right under the line that reads b (the one with JSON.parse):
//      if (typeof jfPost_ === 'function') { const j = jfPost_(b); if (j) return json_(j); }
// 4. Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
// 5. Open JFam on each phone and iPad. It fetches its own key by itself and forgets the HQ code.
//
// How it works: jfAppend_() only adds new rows at the bottom of "jflog". Rows whose id is already there are skipped.
// Existing rows are never changed or deleted, so no backup is needed.

function jfAppend_(b) {
  if (!b || b.tab !== 'jflog' || !Array.isArray(b.add) || b.add.some(r => !r || typeof r !== 'object' || Array.isArray(r) || typeof r.id !== 'string' || !r.id)) return { error: 'bad-request' };
  if (!b.add.length) return { ok: true, added: 0 };
  try {
    ss_();
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      const s = sh_('jflog');
      if (s.getLastRow() === 0) {
        const g = s.getRange(1, 1, 1, 5); g.setNumberFormat('@'); g.setValues([['id', 'ts', 'by', 'k', 'd']]);
      }
      let h = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
      const last = s.getLastRow();
      const idCol = h.indexOf('id') + 1;
      const seen = {};
      if (idCol && last > 1) s.getRange(2, idCol, last - 1, 1).getValues().forEach(r => { seen[String(r[0])] = true; });
      const fresh = b.add.filter(r => { if (seen[r.id]) return false; seen[r.id] = true; return true; });
      if (!fresh.length) return { ok: true, added: 0 };
      const extra = [];
      fresh.forEach(r => Object.keys(r).forEach(k => { if (h.indexOf(k) < 0 && extra.indexOf(k) < 0) extra.push(k); }));
      if (extra.length) {
        const g = s.getRange(1, h.length + 1, 1, extra.length); g.setNumberFormat('@'); g.setValues([extra]);
        h = h.concat(extra);
      }
      const g = s.getRange(last + 1, 1, fresh.length, h.length);
      g.setNumberFormat('@');
      g.setValues(fresh.map(r => h.map(k => r[k] == null ? '' : String(r[k]))));
      return { ok: true, added: fresh.length };
    } finally { lock.releaseLock(); }
  } catch (err) { return { error: 'server', message: String(err) }; }
}

// JFam's own key. It opens only the tab "jflog", so the family's phones no longer hold HQ's secret code.
function jfKey_() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('JFAM_KEY');
  if (!k) {
    const lock = LockService.getScriptLock(); lock.waitLock(30000);
    try {
      k = p.getProperty('JFAM_KEY');
      if (!k) {
        k = 'jf_' + (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
        p.setProperty('JFAM_KEY', k);
      }
    } finally { lock.releaseLock(); }
  }
  return k;
}

// The key if one has been made, else ''. Checking a request never creates it.
function jfHasKey_() { return PropertiesService.getScriptProperties().getProperty('JFAM_KEY') || ''; }

// For doGet. Answers only a plain read of "jflog" with JFam's key. Anything else gets null and the normal HQ checks.
function jfGet_(e) {
  try {
    const q = (e && e.parameter) || {};
    if (q.name !== 'jflog' || Object.keys(q).some(k => k !== 'name' && k !== 'token' && k !== '_')) return null;
    const key = jfHasKey_();
    if (!key || q.token !== key) return null;
    return { rows: read_('jflog') };
  } catch (err) { return { error: 'server', message: String(err) }; }
}

// For doPost. Hands the key to someone who has the HQ code, and lets the key add rows to "jflog" and nothing else.
function jfPost_(b) {
  try {
    if (!b) return null;
    if (b.action === 'jfkey' && b.token === TOKEN) return { ok: true, key: jfKey_() };
    const key = jfHasKey_();
    if (!key || (b.token !== key && b.key !== key)) return null;
    if (b.action === 'jfappend' && b.token === key && !b.app) return jfAppend_(b);
    return { error: 'token' };
  } catch (err) { return { error: 'server', message: String(err) }; }
}
