# Classroom OS: STATUS

**Live:** 108-0481333 at https://classroomos.robmakes.app since 2026-12-31 (Cloudflare version `82ffc172-665a-4a73-99b5-08dbfd779fa7`). The new look and Forms on our own server have been live since 2026-12-30.
**Way back:** `89a48091-39cb-4b19-adf5-a75fffd64a84` = 103-98ca97a (before the timetable change). Before that, `b9c5a20e-2f9d-44be-944f-f7cb01dbc6d8` = 89-0c419bc (before the 31 Dec dev notes). Before that, `f27b73e2-ccc8-4a9d-9fa3-676990662342` = 87-1b9bef4 (new look). Before that, `7cdafb00-a091-44e3-bf47-4f717077d93d` = 22-9bb5245, the old look. Saved forms and class data stay on the server. Never further back than the set-up release 13-fff927a (`477f9f2f-f21b-4668-9d02-dbab4b62b960`).
**Not checked yet on the live site:** a real sign-in since the new look, and a form scanned with a real iPad camera.
**Checked by Rob 2026-12-28:** real Google sign-in and a real iPad.

## "Why isn't my class here?" (A01), built 2027-01-02 on branch `audit-fixes`, LIVE since 2027-01-02
- **Live 2027-01-02 as 112-4ee4411, no migration.** Also: Year not Grade. **To watch:** the browser test 'Behaviour shuts when the class changes' fails on and off: both full runs, 4 of 36 alone, and 1 of 4 without this change, so it was there before. The page stops being ready for a click after Show log, once with 'Target crashed'. The page's own code was idle when caught, so the likely cause is the hidden test browser no longer drawing (not proven). To settle it: Show log then switch class, about 20 times, in an ordinary visible Chrome window.
- The class picker says which app a missing class is in, with a small picture, "Make a class here" and "See the passes" (Rob's pick C + E). `missing.js`, `missing.css` and `app-icons/` are copies from `D:\robmakes-site\missing`: change them there and run `node missing/sync.mjs classroomos`.
- Accounts sends `elsewhere` and `app_off` (live). No migration.
- Names of classes in other apps are taken out of problem reports (`hidden()` in my-apps.js).

## From Rob's dev notes, 31 Dec 2026 (LIVE 2026-12-31 as 103-98ca97a)
- **Subject cards (uyfc):** open beside the day list, never on top of it, so a card can be dragged onto a session.
- **Day list from the clock (xigm):** follows Settings > The day > Which side. Its links open towards the middle of the screen. On a phone there isn't room side by side, so they overlap but stay on the screen.
- **Tucked-away list (dttr):** a yellow "Day list" tab on its edge brings it back; so do S and the Day list button in one press. Screens under 1000 px wide have no tab, because there the list opens from the clock.
- **Points target (4gmp):** tap Target beside the jar, 1 to 1000. Optional `goal` in the saved points, kept for each class, here and on the server. Points saved before load as 20. The jar always draws up to 20 stars, in proportion.
- **Browser pop-ups (e4ng):** moved from the notifications panel to Settings > The day.
- Needs a normal deploy, no migration. The full `npm test` passed in one go, before a last small fix (the tab coming back after Slides); the day list, slides and points tests passed again after it.
- The Day list button in the tray is marked as open only while the list is out.

## Two of Rob's dev notes, 31 Dec 2026 (LIVE 2026-12-31 as 103-98ca97a)
- **Tools get the window (q9dh):** slimmer title bar and one row of buttons in every tool. Seating shows the whole room on boards, iPads and an ordinary phone: desks and names shrink to fit (long names get down to about 9 px on a phone). A phone with the dyslexia font, or a very small one, can still scroll. In a narrow window the less-used buttons move to the three-dot menu. Only long lists scroll (Queue, Points, Behaviour). Rules for new tools: "The board comes first" in `docs/design/overhaul/GUIDE.md`.
- **The tray slides away (pwmv):** the class, tools and Tidy up slide off after about half a second. The clock, bell and temperature stay on a see-through strip. The bottom edge (mouse), the "Tools" button (tap) or Tab brings it back. It stays while a menu from it is open, and on an empty desk. Windows never move for it. Phones keep the tray as it was.
- No migration, a normal deploy.
- **Tests:** on the merged code the full run passed except the browser story "installed app" (the local sign-in took 17 s on a busy PC). It then passed three times out of three alone. Checked live at 1536x695, 1180x820 and 390x844 with pretend names. Not yet tried on a real iPad.

## Using a day again in the timetable (LIVE 2026-12-31 as 108-0481333)
Dev note 20261231-105602-vcra. Rob picked B ("On the day"). Mockup: https://claude.ai/artifact/QEB1E5nHQiK1JoFGGkqoF6 (source `docs/design/timetable-setup/`).
- **Day tab:** "Use Monday on other days" and "Fill Monday". Both ask every time whether to bring everything or just the subjects, and for which weeks, and show the result first. "Set up" is now "Once a year": term dates, subject cards, saved days.
- **Which week:** the button names the term, week and dates.
- **Saved days (`sched_tpl`):** `slots` is unchanged and the whole day sits beside it in `list`. Old patterns hold subjects only, and no longer blank a typed name. Saved days now wait for Save, and Undo covers them.
- Try it: https://claude.ai/artifact/MaNPnSxhXD7B7GFjKkbPVe (private playable copy, slug a69f805b-fec7-4a6b-a1d9-7ca343367455). In a worktree with Windows line endings `scripts/playable.mjs` stops at answer.js; build from a copy with LF.
- Needs a normal deploy, no migration. The full `npm test` passed in one go on top of 103. It passed again on the merged code just before the deploy. Seen once, not changed: the Forms test "nothing about the class or teacher" can fail by chance, because it looks for "3A" or "ann" and the reply holds random codes.
- Tests: `test/stories/reuse.mjs`. Don't run them with PAIR=1 while the dev server is reading a rebuild: it can miss files, and no page starts. Restart `npm run dev`.

## LIVE 2026-12-31 as 89-0c419bc
- **Noise meter:** the microphone goes off when the window is put away or covered (another tool on a phone, slides full screen). Press Start to listen again; the count stays. If only the browser tab is hidden, the meter pauses but the microphone stays on.
- **Scoreboard:** team names are sized by their real width, so "Wombats" isn't cut to "Womb...".
- **Front page:** pictures and film retaken in the new look (made in D:\robmakes-site, `front/sync.mjs classroomos`). Task grid's picture moved to `tools/`, because sync clears anything it doesn't know from `front/`.
- Live as Cloudflare version b9c5a20e-2f9d-44be-944f-f7cb01dbc6d8. Way back: `npx wrangler rollback f27b73e2-ccc8-4a9d-9fa3-676990662342` (87-1b9bef4). No database migration. Checked live: front page on three sizes, and the microphone going off when Noise is minimised.
- **Tests:** everything passes, but not in one go. In the full run (PC busy with another program) "no classes yet" failed (the class picker never opened) and the Forms server didn't start. Both passed when run again. A failed browser test now also prints requests that failed or were slow, so the next "no classes yet" failure should show why.

## Overhaul (LIVE 2026-12-30)
All four tool sets are merged, and Forms now runs on our own server. See the last commit message for the latest full test result.

**Rob's answers for Forms (2026-12-30):** build it on our servers first, then release the new look with it. Names: the teacher picks per form. Typing and taps both, typed answers show live and are never covered first. Answers kept 30 days. The Task grid tool becomes a panel pointing to TaskGrid.
- **Forms:** `worker/forms.js` (saved forms, one "round" per showing), `tools/forms.js` (the window), `answer.html/.js/.css` (the student's page, `/answer#<link>`, no sign-in, nothing kept on the device). `qrcode.js` makes the code on the computer. Needs My apps; Quick poll works without.
- **Code rules:** a new code stops the old one. Closes by itself after 1 day (names) or 7 days (no names). One answer per name; the teacher can delete one so they can go again.
- **Limits:** 200 forms and 400 sets of answers a teacher, 30 questions, 200 answers a set. Tested with 84 answers from three classes at once on this PC, not on Cloudflare. Cloudflare's free daily request limit, shared with the other apps, breaks first.
- **Old forms:** a computer with forms from before is offered a copy of the questions. Old answers and codes stay where they were. The sample wellbeing form is gone.
- **Task grid:** old boards aren't deleted, and are in "Save a copy of everything". The old `?grid=student` link says the board has moved.
- **Gone:** the Supabase settings. Old keys are never put in a share code.
- **Deploy:** adds the `FORM_LIMIT` limiter in wrangler.toml. No database migration.

Left to do:
1. Playable copy (all pretend, saves nothing; downloads don't work in it): artifact G4r2HqRSicuePE2NHGVcNp, rebuilt with `node scripts/playable.mjs`.
2. Rob checks a real scan with an iPad camera, and a real sign-in. "no classes yet" failed once when the PC was overloaded and passes otherwise (if the class list can't load, a message shows and "Manage classes" tries again).
3. Small shared fixes: phone shelf labels touch in the dyslexia font; card tray "Clear" wording; Undo doesn't reach Countdown; the class list reminder covers a maximised window's bottom bar until it closes itself.

Settled 2026-12-30:
- Names never saved to the server: failed once in phase 1, never since. 12 repeats on a busy PC were clean, and every student goes through a look-up that turns a name into an id or drops it (`toIds` in class-data.js).
- "windows as they open": the test browser scrolled the list, not the app.
- Groups could deal a five beside threes when friends are kept together. Fixed. 
- A student page opened on a teacher's computer that still has the older offline helper would have taken the app's place with no internet. `_headers` (`Vary: *` on /answer) stops it; `test/offline.mjs` covers it.
- Scanning limit: 1,200 a minute from one internet address, so about 20 classes opening and sending in the same minute.
- `REPEAT=9 ONLY="words" node test/browser.mjs` runs a story over and over.

## Overhaul, phase 1 (LIVE 2026-12-30)
Cut paper look, Lorikeet colours, Settings as big cards. How to restyle a tool: `docs/design/overhaul/GUIDE.md`.
- **Done:** the desktop, bottom bar and "All tools" tray, day list, windows, menus, dialogs, messages, Settings, Name picker, Timer. Each tool is now its own file in `tools/`, colours in `theme.css`, shared parts in `base.css`, icons in `look.js`, fonts in `fonts/`.
- **Saved settings:** nothing saved is rewritten. Daylight is now Lorikeet; Dusk, Meadow and Sunset are kept and redrawn. A saved accent colour colours the session that is on now and main buttons outside the tools. The dyslexia font now comes with the app (before, it only showed if the computer had it). New and optional: calm screen, size of names.
- **Works differently:** a running timer stops when its window is closed; 1/5/10 min set the time and +1 adds a minute; tap the time to type one. Put-away tools come back from the bottom bar. On a phone one tool shows at a time and the board's layout is left alone.

## From Rob's dev notes, 29 Dec 2026 (LIVE 2026-12-30)
- **Names stay readable (8g3v):** Queue, Points, Behaviour, Jobs and Reminders used to shrink the whole list to fit (28 names in Queue came out under 3 px). Names are now 22 px or more at any window size, 25 px in a big window, in columns when there's room, and the list scrolls. Task Grid still shrinks, as Rob decided.
- **Windows when you switch class (22wq):** a tick box in the class menu, "Keep my windows open when I switch class". Ticked is how it always worked. Unticked, each class brings back the windows it last had on that computer (`@<teacher>:<class>:windows`, tool names and positions only, never sent), and a class with none starts clear. The choice is saved with the other settings. A class-code form's QR or results screen goes back to the forms list on a switch, because it names the old class.
- Still the same for every class, as before: Reminders, Corkboard, Scoreboard, Spinner and the list of saved forms. A name typed into one of those stays there after a switch.
- Needs a normal deploy, no migration. `npm test`: unit 13, server 6, browser 9, all pass.
- **Overhaul picked up again (Rob, 2026-12-30): look A Cut paper, colours 1 Lorikeet, Settings 2 Big cards. Being built on branch `overhaul` (folder D:\classroomOS-overhaul). Not to go live until Rob has played with it. TaskGrid window and Forms going live still wait for his answer:** the overhaul mockup in `docs/design/overhaul/index.html` (looks, Settings layouts, live TaskGrid window). Nothing from it is in the app. Artifact for Rob: https://claude.ai/artifact/G4r2HqRSicuePE2NHGVcNp (republish the same one).

## Front page (LIVE 2026-12-29 as 22-9bb5245 (way back: `c0b44f95-3ecb-45ce-bf7f-d8df5aff6ef6`))
A computer that has never been set up sees the shared front page first: what Classroom OS is, then "Start now" (the welcome steps, as before) or "Sign in with My apps". Once set up or skipped, it opens straight on the tools, as always. Never on `?grid=student`. `front.js`, `front.css` and `front/` are made by `node front/sync.mjs` in D:\robmakes-site: never edit them here. Wired in `openFront()` in index.html. All tests pass (unit 13, server, browser).

## Window fixes (2026-12-28)
Seating showed no desks and the Corkboard no notes (their floors were 0 px high inside the shrink-to-fit wrapper), new rows piled up on each other, Auto-seat's message threw an error, Groups and Settings shrank until unreadable, and shrunk tools lost 28 px off the right edge. Seating, Corkboard, Groups and Settings now fill their window and scroll (`nofit` in `APPS`); the seating floor scrolls when desks don't fit. Test: "windows as they open".
- Desks added before this fix may sit on top of each other: Clear desks and add the rows again.
- Task Grid still shrinks to about a quarter size with 28 students in its default window (made that way for a big TV). Rob to say if he wants it bigger.

## What the new version does
- Signing in is optional. Typed names work as before and stay on that computer.
- Signed in: tick your classes, switch between them in the top bar. Each class has its own points, seating, jobs, task boards and behaviour log. Timetable, theme and layout are shared.
- A class typed before signing in can be brought over once, on a "Match the names" screen. The typed copy isn't changed.
- Names on the screen: first name, plus letters of the initial only when two are the same.
- Names are changed in My apps, never here. "Check for name changes" fetches them.
- Saved on the server: class list ids, points, seating, jobs, task boards. **Stays on the computer:** behaviour log, reminders, cork board, sticky notes, scoreboard, spinner.
- Two computers changed the same thing: it asks which to keep. No internet: keeps working and catches up later.

## Rob's decisions (2026-12-26)
Several classes yes · sign-in optional · class data on the server · bring a typed class over yes · first name then initials · leave the Task Grid window's iPad link alone · no mockup, follow the other apps.

## Limits
60 students a class, 30 classes a teacher. About 150 teachers a day on Cloudflare's free plan (an estimate from requests per call, not a load test); its daily request limit, shared with the other apps, breaks first.
A teacher on the free My apps plan only sees classes made for Classroom OS, so the picker can start empty. School plan and Supporter pass open all their classes.

## How it went live (2026-12-26)
Set-up release 13-fff927a, registered in My apps (`--no-student-sign-in`), secret `ACCOUNTS_SECRET` set (copy in `D:\accounts\.secrets`, git-ignored), then 17-243a645. Accounts 124-ae71f46 added `POKE_CLASSROOMOS`; Owner Console 35-3a3322e added its door. Checked live: 12 fresh loads with no errors, signed-out visitors send nothing to the server, sign-in reaches My apps, the poke answers ok, the test-only routes are shut.

## Next steps
- Rob: sign in for real, on the projector computer and an iPad.
- Tests use Chromium at iPad and phone sizes, not real Safari.
- The portfolio copy (`apps/classroom-os/`) is still the old version.
