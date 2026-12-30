// Brain backup check: if a Sunday backup is missed or fails, it is made the next night.
// Paste steps: script.google.com, your HQ project. Add a new file named backup, paste all of this, save,
// then run setupBackupCheck once. No redeploy.

function setupBackupCheck() {
  ScriptApp.getProjectTriggers().forEach(t => { if (['brainBackup', 'backupCheck'].indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupCheck').timeBased().everyDays(1).atHour(3).nearMinute(0).inTimezone(AU_TZ).create();
  au_run_('brainBackup', au_brainBackup_); // make the missing one now
}

function backupCheck() {
  au_run_('backupCheck', () => {
    const it = DriveApp.getFoldersByName('Brain backups'), names = [];
    if (it.hasNext()) { const files = it.next().getFiles(); while (files.hasNext()) names.push(files.next().getName()); }
    if (bkDue_(names, au_dn_(au_today_()))) au_brainBackup_();
  });
}

// true when the newest zip of any repo is missing or 7 or more days old. today = day number
function bkDue_(names, today) {
  return ['Brain', 'brain-private', 'ST-Kit'].some(repo => {
    const re = new RegExp('^' + repo + '-(\\d{4}-\\d{2}-\\d{2})\\.zip$'); // anchored, so Brain never matches brain-private
    return !names.some(n => { const m = re.exec(n); return m && today - au_dn_(m[1]) < 7; });
  });
}
