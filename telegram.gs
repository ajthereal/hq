// Small helpers that used to live with the Telegram bot. The bot, its digests and telegramSetup were removed on 14 Dec 2026
// (every message now goes to HQ Chat). The file keeps its old name telegram. Paste this over the old one.
// tgEsc_ and tgDn_ are still used by automations and telegram-plus, TG_TZ by telegram-plus.

const TG_TZ = 'Asia/Jakarta';

// Day number (days since 1970-01-01) from a yyyy-mm-dd text, or null.
function tgDn_(s) { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null; }
// Escapes text for the simple HTML the messages use (hqChat strips the tags again).
function tgEsc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
