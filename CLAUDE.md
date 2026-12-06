# Aurum Birtok — VarBro portfolio demo

A luxury real estate **concept** site: the company and all its data are fictional, not a real client.
Static HTML/CSS/JS, no build step, deployed to GitHub Pages from `main`.

- Repo: `vargagyorgy1204-create/aurumbirtok`
- Live: https://vargagyorgy1204-create.github.io/aurumbirtok/

## Testing speed (default = FAST)
- FAST: after a change, one screenshot at 1440x900 and one at 390x844 of the changed section, plus a console-error check. That's it.
- NO Lighthouse, NO frame sequences/videos, NO extra viewports unless the prompt explicitly says "FULL CHECK".
- Lighthouse only when asked, and then 1 run per mode (not a median).
- Screenshots go in `audit/` (git-ignored).
- Keep reports short: what changed, anything I must check, commit hash.

## Demo honesty rules
- Demo sites show no e-mail address — phone placeholder + form only. A form field placeholder may only be `nev@pelda.hu` or `nev@example.com`.
- Phone: `+36 30 000 0000` (a `tel:` link is fine).
- Address: district only (e.g. "Budapest, V. kerület"), never a street or house number, listings included.
- Reviews are signed with initials (first name + initial, "Anna K."), no full names.
- The footer holds the concept sentence: "Koncepció weboldal a VarBro portfóliójához; az elérhetőségek, a vélemények és a számadatok illusztrációk." plus the "Made by VarBro" pill to https://varbro.pro.
- Social buttons are demo buttons without links.
- Keep `<meta name="robots" content="noindex">`.
