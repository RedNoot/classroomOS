# classroomOS

A calm control panel for the classroom projector: timers, name picker, groups,
seating, points, schedule, noise meter and more, in one page. Typed names stay
on the teacher's own computer (localStorage). A teacher can choose to sign in with
My apps instead: their classes are filled in, and points, seating, jobs and task
boards are kept on the server so they follow the teacher. A demo classroom shows
it filled in without touching real data.

## Crash reports and feedback

Crashes are reported automatically, and Settings → 💬 Send feedback sends
bugs and ideas, both through AppReporter (`app-reporter.js`, a copy of the
browser kit from `D:\AppReporter`), which files them in Discord. Every report
is passed through `scrub()` first, so student names are never in a report;
only the class size is sent. The sample classroom sends no crash reports.

## Run it

`index.html` is the app, `my-apps.js` + `class-data.js` the My apps part, `worker/` the server.
Opening `index.html` directly still works for typed names. `npm run dev` starts it with a local
My apps (ports 8843/8844). `npm test` runs every test side by side (about a minute; needs
`D:\accounts` beside it).

What's live, what's next and how to go live: `STATUS.md`.

The icons (`icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`,
`apple-touch-icon-180.png`, `favicon.ico`) are the RedNut family icon from
`D:\Branding\classroomos\icon\` (since 2026-12-10; change them there and rebuild, never by hand).
`manifest.json` makes it installable; `service-worker.js` lets it open with no internet once it
has been opened online (network first for the page, so a deploy shows on the next reload; a new
worker waits for the teacher's "Reload to update").

## Live

https://classroomos.robmakes.app (since 2026-12-10): a Cloudflare Worker. The live version is static files only,
with no server code and no data, until the `my-apps` branch goes live (see `STATUS.md`). `npm run deploy` (only when Rob asks; a class may be using it) refuses
uncommitted changes, copies the site into `.deploy/` with `<commits>-<sha>` stamped into
AppReporter's `data-version` and the service worker's `VERSION`, then runs `wrangler deploy`.
`netlify.toml` is from an older plan and unused.

Teachers' setups are kept per address in each browser, so a teacher who used the portfolio copy
starts fresh here (Settings has export/import to carry a setup across).

A copy also runs on the portfolio site (RedNoot/portfolio, `apps/classroom-os/`).
