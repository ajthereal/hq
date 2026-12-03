# HQ

Single-user personal app for AJ (no computer, works only from the Claude app, Safari, GitHub app). Keep everything simple.

- Plain HTML/CSS/JS, no build step, no framework unless AJ agrees. `index.html` is the shell; styles are in `css/app.css` and the code is split into classic scripts in `js/*.js`, loaded in order by `index.html` (they share globals, so order matters). New features go in their own js file, added to `index.html` and to `SHELL` in `sw.js` (bump `V`). File map in `README.md`.
- Hosted on GitHub Pages. Data in AJ's Google Sheet via Apps Script. No other services.
- No secrets, tokens, tax IDs or bank/card numbers in the repo.
- Today never hides a task: overdue stays pinned, undated shows in a No date strip.
- Meetings added default to 2 hours on the AJ Jonathan calendar.
- Design: Tiimo-style as in `index.html`, dark and light, works on iPhone, iPad and Mac.
- App language is English everywhere (AJ's choice, 1 Nov 2026). Copy in AJ's voice, no AI-sounding patterns.
- Small changes, plain commit messages.
