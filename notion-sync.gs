// Notion Pipeline <-> HQ sync. Paste this file into the SAME Apps Script project as apps-script.gs (it uses ss_, sh_, read_, write_ from that file).
// The Notion token below is pasted ONLY inside Apps Script. Never commit a real token to this repo, it is public.
// Notion is the master for everything. Only Status flows back from HQ to Notion (through the tab "pipelinecmd").
// Tabs written here: "pipeline" (the cards), "pipelinestatus" (one row: did the last sync work).
// No redeploy of the web app is needed for this file.
const NOTION_TOKEN = 'PASTE-NOTION-TOKEN-HERE';
const NOTION_DB = 'a09be2df160d400d96d879b1a497b501';
const NOTION_VER = '2022-06-28';
const PL_STATUSES = ['Script Ready', 'Recorded', 'Editing', 'Scheduled', 'Posted'];
const PL_COLS = ['id', 't', 'st', 'pub', 'fmt', 'hook', 'cta', 'pillar', 'structure', 'week', 'batch', 'views', 'saves', 'leads', 'url', 'edited'];

// AJ runs this once. It replaces any old trigger and then syncs every 5 minutes without Claude.
function setupNotionSync() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncNotion') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncNotion').timeBased().everyMinutes(5).create();
  syncNotion();
}

function syncNotion() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return; // busy, the next run will do it
  let message = '';
  try {
    if (!NOTION_TOKEN || NOTION_TOKEN.indexOf('PASTE-') === 0) throw nerr_(0, 'Notion token is not set in the Apps Script');
    const old = read_('pipeline').filter(function (r) { return r.id; });
    const cmds = plCmds_();
    const pushErr = plPush_(cmds, old);
    plPull_(cmds, old);
    message = pushErr;
  } catch (e) {
    message = plReason_(e);
  } finally {
    try {
      // Written only when ok or message changed, or every ~10 minutes as a heartbeat (HQ shows "sync stopped" when "at" is older than 15 minutes).
      const prev = read_('pipelinestatus')[0] || {}, ok = message ? '0' : '1';
      const stamp = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
      const age = Date.now() - new Date(String(prev.at || '').replace(' ', 'T') + ':00+07:00').getTime();
      if (prev.ok !== ok || (prev.message || '') !== message || !(age < 9 * 60000)) write_('pipelinestatus', [{ ok: ok, at: stamp, message: message }]);
    } catch (e2) { /* nothing more we can do */ }
    lock.releaseLock();
  }
}

function nerr_(code, msg) { const e = new Error(msg || ('Notion error ' + code)); e.code = code; return e; }
function plReason_(e) {
  const c = e && e.code;
  if (c === 0 && e.message) return e.message;
  if (c === 401) return 'Notion rejected the token';
  if (c === 404) return 'Notion cannot see the Pipeline database. Share it with the HQ integration';
  if (c === 429) return 'Notion is busy, will retry';
  if (c) return 'Notion error ' + c;
  return 'Sync error: ' + String(e && e.message || e).slice(0, 120);
}

function notion_(method, path, body) {
  const res = UrlFetchApp.fetch('https://api.notion.com/v1' + path, {
    method: method,
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + NOTION_TOKEN, 'Notion-Version': NOTION_VER },
    payload: body ? JSON.stringify(body) : undefined,
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) throw nerr_(code);
  return JSON.parse(res.getContentText());
}

// Pure mapping from one Notion page to one tab row, kept separate so it can be tested.
function pageToRow_(page) {
  const p = (page && page.properties) || {};
  const text = function (a) { return (a || []).map(function (x) { return x.plain_text || ''; }).join(''); };
  const sel = function (k) { return p[k] && p[k].select ? p[k].select.name || '' : ''; };
  const num = function (k) { return p[k] && p[k].number != null ? String(p[k].number) : ''; };
  return {
    id: page.id,
    t: p.Title ? text(p.Title.title) : '',
    st: p.Status && p.Status.status ? p.Status.status.name || '' : '',
    pub: p['Publish Date'] && p['Publish Date'].date && p['Publish Date'].date.start ? String(p['Publish Date'].date.start).slice(0, 10) : '',
    fmt: sel('Format'),
    hook: p.Hook ? text(p.Hook.rich_text) : '',
    cta: sel('CTA'),
    pillar: sel('Pillar'),
    structure: sel('Structure'),
    week: sel('Week'),
    batch: sel('Record Batch'),
    views: num('Views'),
    saves: num('Saves'),
    leads: num('Leads'),
    url: page.url || '',
    edited: page.last_edited_time || ''
  };
}

// Commands HQ left in the tab "pipelinecmd": rows {id, st, at}. The dummy row (id '-') is ignored.
function plCmds_() {
  return read_('pipelinecmd').filter(function (r) {
    return r.id && r.id !== '-' && PL_STATUSES.indexOf(r.st) > -1;
  });
}

// Step 1: send HQ's status changes to Notion. Returns '' or a plain error message.
// Each command is sent once (remembered in script properties), so an old command left in the tab can never
// overwrite a status AJ changes in Notion later. Commands older than 60 minutes are not sent.
function plPush_(cmds, old) {
  const props = PropertiesService.getScriptProperties();
  let sent = {};
  try { sent = JSON.parse(props.getProperty('PL_SENT') || '{}'); } catch (e) { sent = {}; }
  const byId = {};
  old.forEach(function (r) { byId[r.id] = r; });
  const changed = {};
  let err = '';
  cmds.forEach(function (c) {
    const key = c.st + '|' + c.at;
    if (sent[c.id] === key) return;
    const at = Number(c.at);
    if (at && Date.now() - at > 60 * 60000) return;
    const row = byId[c.id];
    if (row && row.st === c.st) { sent[c.id] = key; return; }
    try {
      notion_('patch', '/pages/' + c.id, { properties: { Status: { status: { name: c.st } } } });
      sent[c.id] = key;
      if (row) { row.st = c.st; changed[c.id] = true; }
    } catch (e) {
      err = 'Could not change Status in Notion. ' + plReason_(e);
    }
  });
  Object.keys(sent).slice(0, -200).forEach(function (k) { delete sent[k]; }); // keep the list short
  try { props.setProperty('PL_SENT', JSON.stringify(sent)); } catch (e) { /* ignore */ }
  if (Object.keys(changed).length) {
    write_('pipeline', old.map(function (r) { const o = {}; PL_COLS.forEach(function (k) { o[k] = r[k] == null ? '' : r[k]; }); return o; }));
  }
  return err;
}

// Step 2: read every page from Notion and write the tab "pipeline".
function plPull_(cmds, old) {
  const pages = [];
  let cursor;
  do {
    const body = { page_size: 100 };
    if (cursor) body.start_cursor = cursor;
    const r = notion_('post', '/databases/' + NOTION_DB + '/query', body);
    (r.results || []).forEach(function (x) { if (x.object === 'page' && !x.archived) pages.push(x); });
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  if (!pages.length && old.length) throw nerr_(0, 'Notion returned no cards, kept the last list');
  if (!pages.length) return;
  const cmdOf = {};
  cmds.forEach(function (c) { cmdOf[c.id] = c; });
  const rows = pages.map(function (pg) {
    const row = pageToRow_(pg), c = cmdOf[row.id];
    if (c && c.st !== row.st && Date.now() - (Number(c.at) || 0) < 3 * 60000) row.st = c.st; // change may still be on its way
    return row;
  });
  const norm = function (list) { return JSON.stringify(list.map(function (r) { return PL_COLS.map(function (k) { return r[k] == null ? '' : String(r[k]); }); })); };
  if (norm(rows) === norm(old)) return; // nothing changed, spare the Sheet
  write_('pipeline', rows);
}
