// HQ Library: "Sync books". Scans the Drive folder "eBooks" and adds every new book to the "books" tab of HQ Data.
// Add this as a new file called library-sync in the same Apps Script project as apps-script.gs.
// It needs no token and no Sheet ID: it reuses ss_(), sh_(), backup_() and EBOOKS_FOLDER from apps-script.gs.
// apps-script.gs also needs one line in doPost (see the comment there). After that, deploy a new version.
//
// What one sync does:
// - Looks at the files directly inside the eBooks folder (the same place HQ is allowed to read from).
// - A file already in the books tab (by file id, or listed in its dups column) is skipped.
// - A new file gets its title, author and language read from inside the EPUB. Other formats use the file name.
// - If a new file has the same title, subtitle and author as a book you already have, it is stored in that book's dups column
//   and does not show up as a second book. Same main title with another subtitle (e.g. a workbook) is its own book.
// - New books go on the shelf "New". Move them to a real shelf by editing the shelf column in the Sheet.
// - Nothing is ever deleted or overwritten. Books that left the folder stay in the Sheet.
// - At most 12 new books are read per tap, so one tap stays inside the Apps Script time limit. HQ taps again by itself.

const LIB_MAX_NEW = 12;
const LIB_HEAD = ['id', 'title', 'subtitle', 'author', 'shelf', 'ext', 'size', 'lang', 'added', 'dups'];
const LIB_EXT = ['epub', 'pdf', 'mobi', 'azw3', 'azw', 'fb2', 'djvu'];

function libNorm_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function libXml_(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}
// Title, author and language from inside an EPUB. Returns null when the file cannot be read.
function libEpubMeta_(file) {
  try {
    if (file.getSize() > 30 * 1024 * 1024) return null;
    const parts = Utilities.unzip(file.getBlob().setContentType('application/zip'));
    const by = {}; parts.forEach(p => { by[p.getName()] = p; });
    const c = by['META-INF/container.xml']; if (!c) return null;
    const m = /full-path\s*=\s*"([^"]+)"/.exec(c.getDataAsString()); if (!m) return null;
    const opf = by[m[1]]; if (!opf) return null;
    const x = opf.getDataAsString('UTF-8');
    const t = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i.exec(x);
    const l = /<dc:language[^>]*>([\s\S]*?)<\/dc:language>/i.exec(x);
    const a = []; const re = /<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/gi; let k;
    while ((k = re.exec(x))) { const n = libXml_(k[1]); if (n && a.indexOf(n) < 0) a.push(n); }
    return { title: t ? libXml_(t[1]) : '', authors: a, lang: l ? libXml_(l[1]).slice(0, 2).toLowerCase() : '' };
  } catch (e) { return null; }
}
// "Cialdini, Robert B" -> "Robert B Cialdini"
function libAuthor_(list) {
  return list.map(n => /^[^,]+,\s*[^,]+$/.test(n) ? n.split(',').map(s => s.trim()).reverse().join(' ') : n).join(' & ');
}
// Last resort: a readable title and author from a file name like "Name - Title_ Subtitle (2012, Publisher) - libgen.li.epub".
function libFromName_(name) {
  let s = name.replace(/\.[A-Za-z0-9]{2,5}$/, '').replace(/\s*-?\s*libgen\.\w+\s*$/i, '')
    .replace(/\([^)]*\)/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/_ /g, ': ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  const i = s.indexOf(' - ');
  return i > 0 ? { author: s.slice(0, i).trim(), title: s.slice(i + 3).trim() } : { author: '', title: s };
}
function libSplit_(full) { // "Be Our Guest: Perfecting the Art" -> title + subtitle
  const i = full.indexOf(': ');
  return i > 2 && i < 70 && full.length - i > 4 ? [full.slice(0, i).trim(), full.slice(i + 2).trim()] : [full.trim(), ''];
}

// Duplicate key: title, subtitle and author must all match. '' when there is no title.
function libKey_(title, sub, author) { const t = libNorm_(title); return t ? t + '|' + libNorm_(sub) + '|' + libNorm_(author) : ''; }

function libSync_() {
  ss_(); // make sure the Sheet exists before taking the lock
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const folder = DriveApp.getFolderById(EBOOKS_FOLDER);
    const s = sh_('books');
    let vals = s.getDataRange().getValues();
    if (!vals.length || !String(vals[0][0]).trim()) { s.getRange(1, 1, 1, LIB_HEAD.length).setValues([LIB_HEAD]); vals = [LIB_HEAD.slice()]; }
    const head = vals[0].map(x => String(x).trim());
    let ci = n => head.indexOf(n);
    if (ci('dups') < 0) { s.getRange(1, head.length + 1).setValue('dups'); head.push('dups'); }
    LIB_HEAD.forEach(n => { if (ci(n) < 0) { s.getRange(1, head.length + 1).setValue(n); head.push(n); } });
    const rows = vals.slice(1);
    const known = {}, byTitle = {};
    rows.forEach((r, i) => {
      const id = String(r[ci('id')] || '').trim(); if (!id) return;
      known[id] = 1;
      String(r[ci('dups')] || '').split(',').forEach(d => { d = d.trim(); if (d) known[d] = 1; });
      const k = libKey_(r[ci('title')], r[ci('subtitle')], r[ci('author')]); if (k && !byTitle[k]) byTitle[k] = i + 2; // sheet row number
    });
    // files directly in the folder, oldest first, so the earliest copy of a title stays the main one
    const files = []; const it = folder.getFiles(), inFolder = {};
    while (it.hasNext()) {
      const f = it.next(), nm = f.getName(), m = /\.([A-Za-z0-9]{2,5})$/.exec(nm), ext = m ? m[1].toLowerCase() : '';
      if (LIB_EXT.indexOf(ext) < 0) continue;
      inFolder[f.getId()] = 1; if (!known[f.getId()]) files.push({ f: f, ext: ext, ts: f.getDateCreated().getTime() });
    }
    files.sort((a, b) => a.ts - b.ts);
    const todo = files.slice(0, LIB_MAX_NEW), left = files.length - todo.length;
    const add = [], added = [], dupSet = {}, newIdx = {};
    let dupes = 0;
    const today = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
    todo.forEach(x => {
      const f = x.f, meta = x.ext === 'epub' ? libEpubMeta_(f) : null, fn = libFromName_(f.getName());
      const full = (meta && meta.title) || fn.title || f.getName();
      const parts = libSplit_(full), title = parts[0], sub = parts[1];
      const author = meta && meta.authors.length ? libAuthor_(meta.authors) : fn.author;
      const k = libKey_(title, sub, author);
      if (k && newIdx[k] !== undefined) { // same book twice in one tap: keep the second as a duplicate of the first
        const r = add[newIdx[k]], d = ci('dups'); r[d] = r[d] ? r[d] + ',' + f.getId() : f.getId(); dupes++; return;
      }
      if (k && byTitle[k]) { (dupSet[byTitle[k]] = dupSet[byTitle[k]] || []).push(f.getId()); return; }
      const o = { id: f.getId(), title: title, subtitle: sub, author: author, shelf: 'New', ext: x.ext, size: String(f.getSize()),
        lang: (meta && meta.lang) || 'en', added: today, dups: '' };
      add.push(head.map(h => o[h] == null ? '' : o[h]));
      if (k) newIdx[k] = add.length - 1;
      added.push(title);
    });
    if (add.length || Object.keys(dupSet).length) backup_('books');
    Object.keys(dupSet).forEach(row => {
      const cur = String(s.getRange(Number(row), ci('dups') + 1).getValue() || '').split(',').map(d => d.trim()).filter(Boolean);
      dupSet[row].forEach(id => { if (cur.indexOf(id) < 0) { cur.push(id); dupes++; } });
      const c = s.getRange(Number(row), ci('dups') + 1); c.setNumberFormat('@'); c.setValue(cur.join(','));
    });
    if (add.length) {
      const at = s.getLastRow() + 1, g = s.getRange(at, 1, add.length, head.length);
      g.setNumberFormat('@'); g.setValues(add);
    }
    let missing = 0;
    rows.forEach(r => { const id = String(r[ci('id')] || '').trim(); if (id && !inFolder[id] && !String(r[ci('dups')] || '').split(',').some(d => inFolder[d.trim()])) missing++; });
    return { ok: true, added: added, dupes: dupes, left: left, missing: missing, total: rows.filter(r => String(r[ci('id')] || '').trim()).length + add.length };
  } finally { lock.releaseLock(); }
}
