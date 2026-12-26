# Classroom OS: STATUS

**Live:** 12-c606493 at https://classroomos.robmakes.app (static files only, no sign-in).
**Built, not live (2026-12-26):** My apps sign-in and classes, on branch `my-apps`. Deploy only when Rob says.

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

## Going live (needs Rob's yes; outside school hours)
1. In `D:\accounts`, register the app (writes the secret to a git-ignored file, never print it):
   `node scripts/add-app.mjs classroomos "Classroom OS" --return https://classroomos.robmakes.app/api/accounts/return --no-student-sign-in`
2. First release: today's live site plus an empty `Directory` class and migration v1. Cloudflare can't roll back past a release that adds a storage class, so it goes alone. This small release still has to be made, from `main`.
3. Set the Worker secret `ACCOUNTS_SECRET` from that file.
4. Merge `my-apps` into `main`, `npm test`, `npm run deploy`. Way back: the release from step 2.
5. Check a real sign-in, then merge and deploy `classroom-os-poke` (`D:\accounts`) and `classroom-os` (`D:\OwnerConsole`). The console's deploy fails if done before step 4.
6. Update `D:\AppReporter\fixing\apps.json`: it still says static files only.

## Next steps
- Rob: try it on the projector and an iPad once live.
- Not tested by a browser: the "Make a new class" trip to My apps and back.
- The portfolio copy (`apps/classroom-os/`) is still the old version.
