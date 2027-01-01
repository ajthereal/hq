# HQ

Personal work app for AJ. Plain HTML, no build step, no server.
Hosted on GitHub Pages. Data lives in a Google Sheet through `apps-script.gs`. Without it the app starts empty (no sample data) and keeps tasks on the device only. Secret values (HQ secret code, push link and secret) go only in a `keys` file in the Apps Script project; `keys.gs` here is the template with placeholders, so pasting the other files never overwrites them.
`?preview` in the URL shows the iPhone/iPad/Mac preview switch.

## Files

`index.html` is the shell. It links `css/app.css` and loads these classic scripts in this order (they share globals, so keep the order). Any new js file also goes in `SHELL` in `sw.js`.

| File | Holds |
|---|---|
| `js/core.js` | icons, helpers (ic, esc, toast, sheet, haptic), app state (tasks start empty, filled from the Sheet) |
| `js/kit.js` | shared UI pieces: header pill with sync dot, top bar and back link, empty card, segmented control, scroll edge fade |
| `js/sync.js` | Google Sheet sync: CFG, sync status and banner, merge guard (MG*), fetch wrapper |
| `js/tasks.js` | tasks, events, habits push/pull, getTab/postTab, people store, Closer's shared day (crmday, read only), extra tabs (XT) |
| `js/data-who.js` | WHO growth table (data only) |
| `js/health.js` | Health tab (hx*) |
| `js/people.js` | people helpers, follow-up queue, contact log, WhatsApp/IG openers |
| `js/lists.js` | Lists (Namelist) tab, promo finder |
| `js/sample.js` | people helpers (`people` starts empty, filled by `buildPeople`), dates, lead and pace |
| `js/today.js` | Today tab: rows, cards, schedule, quick add, day swipe |
| `js/people-page.js` | People (Focus / My group) tab |
| `js/monitoring.js` | Team numbers: team model, report, nudges, the spotted people per month and their picker, Past months wheel; Focus and Genealogy of the old look's Monitoring |
| `js/spot-logic.js` | Pure rules: one entry per person out of the PDF's BRs, Rising and the goals tree, and the report to the uplines; tested |
| `js/more.js` | More (settings) page |
| `js/recordings.js` | Recordings tab and player |
| `js/genealogy.js` | nav lists (NAV, SIDE) and the Genealogy view |
| `js/render.js` | renderNav, render, renderInner, add sheet |
| `js/trips.js` | Trips tab |
| `js/ui.js` | screen fit, theme, input handlers, complete task |
| `js/gen-import.js` | Genealogy PDF import |
| `js/brain-note.js` | Brain note sheet |
| `js/stock.js` | Stock tab: balances, rack, forms (pure logic sits between `STK-LOGIC-START` and `STK-LOGIC-END` so node can test it) |
| `js/crm.js` | CRM buttons: + New name on People, Moved up and Said no per person (move-up map, reasons and 3-month rule match `crm.gs`) |
| `js/handlers.js` | main click and key handlers |
| `js/chat.js` | Chat tab: threads (Leads, Meetings, Monitoring, System, Daily) read from the `notifs` tab, unread badge on the nav, Open and WhatsApp buttons |
| `js/notify.js` | Notifications sheet (More > Settings), push sign-up on this device, deep links `?go=today`, `?go=monitoring`, `?go=person:<id>` |
| `js/closer-logic.js` | Closer's `logic.js`, copied unchanged inside `var CL=(...)`: name matching, people to message, stage rules |
| `js/day-logic.js` | Daylight look, pure rules (which Today screen, hour colours, how-did-it-go changes); tested |
| `js/day.js` | Daylight look: old/new switch, shell, Today / Team / Find navigation |
| `js/day-today.js` | Daylight Today: hero, bands, people to message, how did it go, close the day |
| `js/auto-watch.js` | two To do warnings from the Chat rows: Brain backup 9 or more days old, and no message at all for over 26 hours; tested |
| `js/day-add.js` | Daylight Add screen (task, meeting, person) |
| `js/day-team.js` | Daylight Team: org goal, the Spotted / All names switch with the picture and list, and the report sheet |
| `js/goals-logic.js` | Set goals: which month, who is listed, the rows, history from the genealogy rows, and where the goals are used (pure rules) |
| `js/day-goals.js` | Set goals page under Team (Daylight look) |
| `js/day-gen.js` | Genealogy page under Team (Daylight look): Team and Group trees as plain rows |
| `js/group-logic.js` | Group PDF, pure rules: parser, what changed, matching names to HQ, birthdays and order dates, Needs you; tested |
| `js/group.js` | Group PDF in the app: preview and save (tab `groupfile`), the Group tree from it, Match names, Needs you |
| `js/day-find.js` | Daylight Find: one search field over people, tasks, lists, trips, purchases, recordings; a way into the other pages |
| `js/year-logic.js` | The year page, pure rules: monthly targets, committed three months in a row, the week's circles, free time for reels, the money estimate, the two messages; tested |
| `js/day-year.js` | The year page (Daylight look): dream on top, volume, committed BRs, lines, a trip with a count of accounts (`trip`, `tripGoal`, `tripWho` in the `set` row), two books a month; dreams and photos, Paid off, My week; Go talk to someone and Report my day on Today |
| `js/class-logic.js` | RCP attendance, pure rules: first fill, joining names, came from ticks or old lists, teams (who is under who), message texts; tested |
| `js/day-class.js` | RCP attendance page (Team, Find, Today; a link on Monitoring in the old look). Sheet tabs `classpeople` and `classlog`; old `teamdata` mtg rows are read only |
| `js/cleanup.js` | People clean-up page (Find > Clean up, old People > Clean up, `?go=cleanup`): doubles, links to Nu Skin accounts and Group tree names, old merges; birthday fields for Edit contact. Pure logic between `CLN-LOGIC-START` and `CLN-LOGIC-END`; tested |
| `people.gs` | Apps Script, not loaded by `index.html`: the People clean-up ops (merge, undo, links, repair). See People clean-up below |
| `year.gs` | Apps Script, not loaded by `index.html`: dreams, photos, the money page and the messages through the day. See The year page below |
| `backup.gs` | Apps Script, not loaded by `index.html`: a daily 03:00 check that makes the Brain backup when the newest one is 7 or more days old or missing. Paste steps at the top (run `setupBackupCheck` once, no redeploy). Running `automationsSetup` or `hqAuditSetup` again brings back the old Sunday trigger too, which is harmless |
| `vg-sync.gs` | Apps Script, not loaded by `index.html`: action `vgsync` for the Nu Skin V&G pull (ajthereal/nuskin-pull, every 2 hours): extras into tab `vgdaily`, status line in Chat, Monitoring (one push with what moved; failures buzz). Paste steps at the top |
| `js/boot.js` | start-up, new day reload, new version notice |

Library and Content (Studio) moved to their own apps, ajthereal/Library and ajthereal/studio. Their Sheet tabs (books, bookprog, booknotes, bookshelf, pipeline, pipelinestatus, studio) and the Apps Script parts they use stay.

## Daylight look

A second look, off by default. The old Today offers it ("The new HQ is ready", Try it); Find > Go back to the old HQ leaves it; `?look=day` or `?look=old` does the same. The choice is `hq-look` on the device. Styles are `css/day.css`, scoped to `html.dayon` / `#frame.day` (because `#frame` then has the class `day`, the week strip rules in `app.css` are on `button.day`). `render()` hands over to `dyRender()`; Team and Find are its own screens; the old pages (and Monitoring's sub-tabs) render as before inside the new shell with a back link. Other parts add rows to Today's To do with `DYTODO.push(function(){return [{id,text,right,tap,tick}]})` (see `js/day.js`). In both looks a new toast replaces the one on screen, except that one with Undo stays for its own time unless another Undo comes. The scripts load after `chat.js`, before `boot.js`. Font: Hanken Grotesk in `assets/fonts` (OFL).

Today's people to message are Closer's: HQ reads the `crmday` tab (and `crmcfg`, both read only), keeps a copy on the device (`hq-crmday`) and never picks its own. With no list for today the hero says to open Closer once. Device-only keys: `hq-who` (your answer to "Who is it?"), `hq-went` (how a meeting went). Answers also write the people row, `touchlog`, and `evdone` (with a `note`).

## People clean-up

`people.gs` (Apps Script, paste as a new file `people`, add its one line under the token check in `apps-script.gs`, redeploy; no setup run) answers POST `{token, action:'people', op, ...}`. Every op takes the script lock, keeps a safety copy of each tab it changes (`backup_`) and writes only the cells it changes, never a whole tab. Answers `{ok:true, ...}` or `{error, message}` (plain English). Pure logic between `PPL-LOGIC-START` and `PPL-LOGIC-END`, tested with a fake Sheet in `tests/people.test.js`.

- New `people` columns (added at the end when first used, never moved): `officialName, nuskinId, aliases, address, city, mergedInto, customerSince, vipTier, aroStatus, aroNext, clientId`. Birthdays are `yyyy-mm-dd`, or `--mm-dd` without a year; old text like "5 March" still reads.
- New tabs: `links` (`id, date, system, externalId, externalName, phone, personId, status, reason, score, decided, by, data`; status suggested, confirmed, new or notmine; system `vg` for a Nu Skin account, `tree` for a Group tree node), `mergelog` (`id, date, keptId, mergedId, keptName, mergedName, by, changes, undone`; changes is JSON of every cell and history row changed), `notdupes` (`a, b, date`, ids sorted).
- History that points at a person id: `touchlog.pid, purchases.pid, listmembers.pid, stagelog.personId, encounters.pid, links.personId, treenodes.hq`.
- `merge {keepId, mergeId, pick}`: blanks filled from the other entry, a field filled differently on both takes the other value only when picked, notes and tags from both, the name not kept goes into aliases, later lastContact/lastOrder, earlier added. The other row becomes stage Merged with `mergedInto`. All its history moves to the kept id (a list place the kept person already has stays as it is and is listed in `left`). One stagelog line, one mergelog row. Answers `{mergeLogId, keptId, mergedId, name, people, moved:{tab:n}, left}`.
- `unmerge {mergeLogId}`: puts back each cell that still holds what the merge wrote (others come back in `changedSince`) and each moved row (found by its key cells or fingerprint). Once only. Answers `{restored:{people, tab:n}, changedSince, notFound}`.
- `notdupe {a, b}`: `{added}`. `repair {}`: every Merged row's target (mergedInto, else "merged into <id>" in notes, chains followed); history moved, one mergelog row each (by repair, undoable). Answers `{fixed, moved, unresolved:[{id,name}], left}`.
- `suggest {system, items:[{externalId, externalName, phone, email, birthday, address, data}]}` (HQ, and later the nightly Nu Skin sync with the HQ token): match by same phone, then same name (name, aliases or official name, titles and "Surname, Given" handled), then close spelling; several equal matches give no candidate. Answers `{linked:{externalId:personId}, suggested, confirmed}`. crmcfg key `autoLinkPhone` = 1 confirms same-phone matches at once (off unless set).
- `link {linkId, decision:'same'|'new'|'notmine'|'undo', personId?}` and `suggestTree {}` (blank-hq nodes of the newest Group snapshot).

Who fills what: name, aliases, stage, tags, notes, nextDate are AJ's. officialName, nuskinId, aroStatus, aroNext, customerSince, vipTier come from the Nu Skin sync. lastOrder only moves to a newer date. phone, birthday, address, email are AJ's first; the sync fills blanks only. Nothing merges or links without a tap in HQ.

## Spotted people and the upline report

- The spotted list is per month: `teamdata` row type `focus`, `note` = JSON array of names (60 at most). A note that is not an array counts as no list. Names picked on a device are sent to a Sheet with no readable list once; a note that holds a goals tree is left alone until the picker is used, and that change writes over it.
- Goals set on Team > Set goals are in the tab `teamgoals`, one row per person per month (`id, period, name, key, goal, team, note, at`; points, empty = not set; rows are never deleted; merged field by field). A month with any goal or team goal there ignores the goals tree's goals for people and legs; other months use the tree. The note is shown only on that page. `automations.gs` still reads the tree.
- Picker: every BR in the PDF, the month's Rising names and the names in the goals tree, one entry per person (genealogy key, then name; two possible matches stay apart).
- Past months opens the Team page for that month, read only. From the 1st to the 12th a line says who is still under 3,000.
- Team shows the spotted or all names (all names = everyone Edit names offers: BRs, Rising, Others). In the picture everyone with points gets a name where it fits; the list below always has everyone.
- The report (Team > Copy report) holds only the spotted people, by leg, with goals from the goals tree. Its line layout is `SPLINE` in `js/spot-logic.js`.

## Group PDF

The same upload button reads the Team and the Group report (line "Genealogy type"). Group rows are kept in the tab `groupfile` (created by itself): a row only when a person is new, changed or gone, plus one `_file` row per upload, so the newest row per `key` (name and join date) is how things stand and nothing older is deleted. `pid` is the person in HQ, `-` for left out. An HQ person only gets an empty birthday filled and a newer last order.

## Tests

`node tests/run.js` (no dependencies) runs `tests/*.test.js`: the people joining and report in `js/spot-logic.js` (`spot.test.js`), the To do warnings and the backup check (`watch.test.js`), the Daylight rules in `js/day-logic.js` (`day.test.js`), the merge guard `mgMerge` and where its base is kept (`mgbase.test.js`) in `js/sync.js` (loaded into a vm with stubbed globals), the stock logic between `STK-LOGIC-START` and `STK-LOGIC-END` in `js/stock.js`, `normPhone` in `js/people.js`, the shifted task rows, no-reply list, personal goal and date wording (`repairs.test.js`), and the CRM logic in `crm.gs` (people diff, funnel summary, widget moves) plus the helpers between `CRM-LOGIC-START` and `CRM-LOGIC-END` in `js/crm.js`, and the genealogy PDF parser between `GP-PARSER-START` and `GP-PARSER-END` in `js/gen-import.js` (`genimport.test.js`), `people.gs` (`people.test.js`) and the clean-up logic in `js/cleanup.js` (`cleanup.test.js`). Run it before pushing a change to those files.

## Sync notes

Open and resume read the whole tabs with one request (`?names=a,b,c&days=90`, `batchRead` in `js/sync.js`); an Apps Script without it answers without `tabs`, and HQ then reads each tab on its own for the rest of the session. A batch answer that is not JSON (a Google error or quota page) counts as a failed read for those tabs; batch stays on. `pullTasks()` (resume) skips if the last pull began under 2 min ago, `pullTasks(1)` (open, online, retry) forces it. A read that began before that tab's last save started or ended, or while a save runs, is ignored, so an older read never replaces a fresh edit on screen. Merge writes send `base` (rows read before the merge). The merge base (the tab as HQ last read it) is kept in memory and saved on the device as `hq-base-<tab>` only while a save for that tab waits (PEND or DIRTY), so a save queued before a reload still finds it; a `stale` answer re-runs read, merge and write once. Sheet reads give up after 15 s, writes are never aborted. The service worker (`sw.js`) serves cached files with no background refresh and installs each version (`V`) as one full set or not at all; bump `V` on every deploy. The device copy of `teamdata` keeps snaps of the last 60 days only.

## Stock

Every Nu Skin item is in one place: rack (mine), owed (a customer paid), lent (a team member uses it first), onway (ordered, not picked up). The stock Sheet (`STOCK_SHEET` in `apps-script.gs`) has tabs `Products` (Name, Group, Kind, Contents, Swap, Active) and `Moves` (append only: Logged at, Date, Batch, Action, Product, Qty, Expiry, From, To, Person, Place, Ref, Photo link, Notes). Balances are never stored, `stkBal()` adds up Moves. Apps Script: GET `stockv2` returns both tabs, POST `stockmove` validates and appends one batch (kinds order, arrived, give, lend, return, change, count, product). The old `Log` tab is read-only history (`stocklog`). After pasting a new `apps-script.gs`, redeploy.

## The year page

`year.gs` (Apps Script, paste as a new file `year` with the latest `apps-script.gs`, run `yearSetup` once, then redeploy). This repo is public: dreams, amounts, goals, names and photos live only in the tab `year` of the HQ Data Sheet (`id, kind, data, at`; kinds `set`, `dream`, `day`, `debt`; `data` is JSON) and in the private Drive folder `HQ year photos`.

- HQ talks to it with POST `{action:'year', op}`: `get`, `save`, `debt`, `photo`, `pic`, `secret`. The tab cannot be read or written by name (`apps-script.gs` answers `private`).
- A dream with Keep it secret is left out of `get`, never stored on the device, and opens only with its own code (first code typed becomes the code; only a hash is kept, in script property `YEAR_CODE`; delete that property to choose a new one). Five wrong tries close it for ten minutes.
- `yearTick` runs every 5 minutes and sends each message once in its hour through `hqChat` with push: 09:00, 14:00, 20:30 and Sunday 18:00. The times are changed in HQ, 2027 > Change the numbers. `yearStop` stops them.
- Reels times go on the main calendar as "Time to record reels"; the meeting brief is the notification.
- Links: `?go=year`, `dreams`, `week`, `money`, `talk`, `report`.
- Photos are kept on the device in the cache `hq-year-photos`, which `sw.js` leaves alone on updates.

## Notifications

`notify.gs` (Apps Script) keeps the devices in the `pushsubs` tab, logs every notification in `notifs` (append only) and sends through the Supabase edge function `hq-push` (project transformwithst, source in `supabase/hq-push/index.ts`). The push secret is the VAPID private key; it lives only in the Apps Script copy, never in this repo. Run `notifySetup` once after pasting.

## Chat

`chat.gs` (Apps Script, paste as a new file `chat`, then run `chatSetup` once) holds `hqChat(kind, title, body, url, push)`. Every outbound message goes through it and lands in the `notifs` tab with a 7th column `kind` (leads, meetings, monitoring, system, daily); HQ shows them in the Chat tab (`js/chat.js`), reading the tab with `tail=400` (last 400 rows; an Apps Script without `tail` sends the whole tab and HQ keeps the last 400). Old follow-up pushes (title Follow up) are not shown. Only these buzz the phone: new quiz leads, meeting briefs, failures, and the Monitoring line about stale team data. Everything else is quiet (status `chat`). `chatSetup` removes the daily follow-up push and the three Telegram digests; follow-ups live in People, Relationship Reconnect. Telegram stays only for inbound (text to task); HQ itself no longer reads `tglog` or shows a Telegram tile in More. `notify.gs` and `telegram.gs` are not changed. `automations.gs` and `telegram-plus.gs` fall back to the old Telegram message while `hqChat` does not exist yet. A person whose next step starts with ON HOLD counts as waiting.

## CRM funnel

`crm.gs` (Apps Script, paste as a new file `crm` with the latest `apps-script.gs`, run `crmSetup` once, then redeploy) turns the `people` tab into a CRM for the iPhone funnel widget. Stages stay the same. Groups for the widget: new = Namelist; talking = Relationship; presented = Prospect, Closing, Warming Partner; closed = Customer, TRME Active, Partner. Not Now is outside the funnel.

- Every HQ save of `people` is compared with the Sheet (`crmPeopleDiff_`): a stage change appends one line to `stagelog` (`date, personId, name, from, to, reason, via`, append only), new people get `added` (yyyy-mm-dd), and `noReason` is cleared when someone leaves Not Now.
- `crmSetup` makes the widget key (script property `WIDGET_KEY`, not the HQ secret code), the `stagelog` tab and the `added` and `noReason` columns, and logs the widget address. `crmNewKey` replaces the key.
- GET `?name=funnel&key=<widget key>` (or `token=<HQ secret code>`) answers:
  `{ok, today, month, daysLeft, newNames:{today,week,month}, moves:{today,week,month}, groups:{new,talking,presented,closed}, stages:{<stage>:n}, untouched, saidNo:{today,week,month}, next, queue:[up to 5], updated}`.
  A person is `{id, name, stage, group, phone, ig, wa, igUrl, why, up:[move-up options]}`. Weeks start Monday. `moves` counts people with a net forward move in the window (a move that was undone does not count). `saidNo` counts people still in Not Now who moved there in the window. The queue is follow-ups due (oldest first), then new names not contacted yet (newest first), then talking or presented people with no next step (oldest contact first); waiting and on hold people are left out.
- POST `{action:'move', key, personId, toStage?, from?}` or `{action:'no', key, personId, reason, from?}` (reason: not interested, money, timing, other) writes only the changed cells of that row, appends one `stagelog` line (via `widget`) and answers `{ok, person:{id,name,from,to}, summary}`. Errors: `{error, message}` with `not-found`, `bad-stage`, `no-next`, `bad-reason`, `changed` (with the current `stage`, when `from` no longer matches).
- Move = next stage (Closing and TRME Active offer a choice), last contact today, next follow-up by the stage's usual gap if none is set ahead. Said no = Not Now, the reason, next follow-up the same day 3 months later (last day of the month if that day does not exist), next step Try again.

## Stock app

`stock/` is Stock as its own home-screen app at /stock/ (iPhone and iPad). It is the same origin as HQ, so it uses the same saved connection (`hq-sync`), the same device copy of the stock (`hq-stock2`) and the same `stockv2` and `stockmove` calls. It loads `js/core.js` and `js/stock.js` (rules, forms, saving) and nothing else from HQ: `host.js` holds one-line copies of the few HQ functions `js/stock.js` needs (a test fails if they drift), `stock-logic.js` is the pure logic of the new screens, `app.js` the screens, `stock.css` the Daylight look. The root `sw.js` caches it (bump `V`). A new icon on iPhone starts with empty storage: in HQ use More, Copy connection for another app, then paste the line into either field. That line holds the secret code, so it never goes in a link or in the repo.

Saving (both apps, `stkSend`): if the reply is lost the form locks and Try again resends the same body with the same `rid`, until the Sheet answers ok or refuses the move. Test: `tests/stockapp.test.js`.

## Health app

`health/` is Family Health as its own home-screen app at /health/ (iPhone and iPad), built like the Stock app: same saved connection, same device copies, same first screen. It loads HQ's `js/core.js`, `js/sync.js`, `js/tasks.js`, `js/data-who.js` and `js/health.js` (rules, ranges, forms, merge on save), `js/health-plan.js` (checkup due logic), `stock/stock-logic.js` (the connection line) and `stock/stock.css` (the Daylight base). `host.js` holds what those scripts expect from the rest of HQ, `app.js` the screens, `health.css` the health styles.

Sheet tabs added (the Apps Script creates them, nothing to paste): `healthplan` (`id, pid, what, every, last, next, booked, place, note, off`, filled once by the app when empty) and `healthasks` (`id, pid, text, done`, questions for the doctor). Optional columns in `healthpeople`: `me` (1 marks "You", else the only adult man), `glasses` (1), `meds`, `allergies`, `notes`. `js/health-due.js` adds at most one health line a day to the Daylight To do. Test: `tests/healthapp.test.js`.
