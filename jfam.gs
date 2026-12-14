// JFam: lets the JFam family app add log rows to the tab "jflog" without rewriting the whole tab.
// 1. In your Apps Script project add a new file, name it jfam (next to apps-script, notify, chat).
// 2. Paste this whole file in and save.
// 3. In apps-script, in doPost, paste the one line from doPost-line.txt right below the line that starts with: if (b.action === 'syncbooks')
// 4. Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
//
// How it works: jfAppend_() only adds new rows at the bottom of "jflog". Rows whose id is already there are skipped.
// Existing rows are never changed or deleted, so no backup is needed. The token is already checked in doPost.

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
