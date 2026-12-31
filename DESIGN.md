# HQ design system

Calm & soft, Tiimo evolved (chosen by AJ, 20 Nov 2026). Light and dark follow the device; iPhone and iPad are designed equally.

## Color
Time-of-day pastels are the color language. Everything else stays neutral.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #F1F2EF | #141517 | page |
| `--card` | #FFFFFF | #1D1F22 | rows, cards (no borders) |
| `--card2` | #E7E9E4 | #26282C | segments, chips, pressed |
| `--ink` / `--mute` | #1A1C1E / #62666B | #F2F2EF / #9EA2A8 | text |
| `--morning-bg/ink` | #EFE5A2 / #4A430E | #6E6A30 / #FFF8CF | morning |
| `--aft-bg/ink` | #F2D0DD / #5A2240 | #6B3A52 / #FFE6F1 | noon |
| `--eve-bg/ink` | #D9D2F5 / #2F2466 | #4A3F82 / #EEEAFF | evening |
| `--late-bg/ink` | #F5CDB8 / #6A2A0C | #8A4325 / #FFEDE3 | overdue, badges |

## Type
- Headings and group pills: Gabarito 600/700, self-hosted in `assets/fonts` (works offline).
- Everything else: the iOS system font. Numbers use tabular figures.
- Sentence case everywhere. No all-caps labels.

## Layout
- iPhone: labelled tab bar with 5 items: Today, People, Monitoring, Library, More.
- iPad: grouped sidebar (Every day / Make / Personal), Settings & sync at the bottom.
- People = Focus (was Work), My group, Lists, switched by the segment under the title.
- Today: the day rail runs morning → noon → evening down the left, with a "Now" line in the current part of the day.

## Rules
- Rows are borderless cards, 16px radius, at least 60px tall, tick targets 44px.
- Calendar events are marked by a dot in their part-of-day color, not a side bar.
- Text contrast at least 4.5:1, functional text never under 11px.
- Header pill on every tab: sync dot (says Not connected or Not synced when it matters), then the menu, then the tab's own +.
- One segmented control (`segc`) for every in-page view switch, one empty card (`emptyCard`: title, one line, optional button). Both live in `js/kit.js`.
- Small colored text in light mode uses the text tokens `--ok-t`, `--warn-t`, `--crit-t`, not `--ok` / `--warn`.

## Daylight
The new look (`css/day.css`). The one colour idea: the hour of the day. Everything else is neutral.
The app icon (`icons/`) is the bands of a day.

| Hour | Name | Light bg / ink / soft | Dark bg / ink / soft |
|---|---|---|---|
| 4 to 6 | dawn | #FCF3CB / #3D3405 / #665A1C | #2A2610 / #F6EDC4 / #C4B984 |
| 7 to 11 | morn | #F8DF7E / #3A3003 / #5B4C0C | #57420D / #FFF0BA / #DEC886 |
| 12 to 14 | noon | #FBCF93 / #46290A / #6B4517 | #4C2F10 / #FFE3C2 / #DDB78B |
| free, noon and afternoon | free | #FCE3CD / #46290A / #73502B | #33220F / #FFE3C2 / #CDA97F |
| 15 to 17 | aft | #F4B9A8 / #4A1B12 / #6E3126 | #4D231A / #FFD9CF / #DFA799 |
| 18 to 20 | eve | #D9C4EC / #2A1F58 / #4B3E80 | #352A5E / #E9E1FF / #B9ACE4 |
| 21 to 3 | night | #262350 / #F0EDFF / #BDB6E6 | #1A1838 / #F0EDFF / #B3ABDD |

Page #FFFFFF / #101013, ink #1B1B1F / #F3F3F5, muted #5E5E66 / #A6A6AE. Orange #F97316 / #FF8A3D is for points only.

Type: Hanken Grotesk. Hero name 84px (iPad 132), shrinks to fit two lines, never under 44. People names 48px. Band titles 26, 22, 21, 19px (iPad 36, 30, 27, 23) in bands 62, 58, 52, 48px (iPad 88, 80, 76, 72). Body 16 to 18px.

Rules: the date strip takes the step before the hero's colour. Nav is four words (Today, the year, Team, Find) and a round +, at the bottom on iPhone and in a 128px rail on iPad. Sheets have 28px top corners. Sync is silent when fine. Words are plain sentence case: no middle dots, arrows, all caps, emoji or exclamation marks. Tap targets 44px or more.
