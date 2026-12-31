# How to restyle a tool

The look is **Cut paper** in **Lorikeet** colours. The target is `index.html` in this folder. The pattern to copy is `tools/names.js` + `tools/names.css` (a list of students) and `tools/timer.js` + `tools/timer.css` (one big thing).

## Your files, and the ones you leave alone
- Each tool is `tools/<id>.js` and `tools/<id>.css`. Edit only those two for your tools.
- Leave `index.html`, `theme.css`, `base.css`, `look.js`, `my-apps.css` and `service-worker.js` alone: they are shared. If you need a change there (a new icon, a different window size, a missing part), do what you can in your own files and put the change you want in your report.
- Never edit `front.js`, `front.css` or `front/`: they are generated.
- Tests for your tools go in a new file, `test/stories/<your-set>.mjs`. It is picked up by itself. Copy `test/stories/look.mjs`.
- One git worktree and one branch each. Run tests with your own `PORT_OFFSET` (10, 20, 30, 40), so two people's tests don't collide.
- Start every CSS rule with your tool's own class (`.dice …`), so it can't touch another tool.

## Colours and sizes: never type one in
Inside a window, `--c` is already this tool's colour. Use:

| For | Use |
|---|---|
| a coloured block, and the words on it | `var(--c)` with `var(--onc)` |
| pale background, darker edge, coloured words on paper | `--tint`, `--edge`, `--accent-text` |
| paper, words, quieter words, thin lines | `--paper`, `--ink`, `--soft`, `--line` |
| right, careful, wrong (always with a word or shape too) | `--good`, `--warn`, `--bad` |
| corners, small shadow, gaps, tap size, settling movement | `--r`, `--lift-s`, `--gap`, `--pad`, `--tap`, `--lay` |
| a student's name | `calc(var(--name)*var(--ns))`: 22 px or more, and it follows the teacher's "Size of names". One exception: Seating shows the whole room (except on a very small phone, or a phone with the dyslexia font), so its names shrink when they must |
| any other words | 16 px or more |

`--surface`, `--ink-soft`, `--surface-2`, `--accent` are old names kept so unrestyled tools work. Replace them as you go.

## The board comes first (Rob, 2026-12-31)
- What the class looks at gets the window. The title bar is `--head` (36px), the edges are `--pad` (10px inside a window).
- One row of buttons, never two. Put `data-strip` on the row and `data-drop="1"`, `"2"`… on what can leave it, first to go first. `fitStrips` in `look.js` hides them when there's no room, and each one must be in `win.moreMenu`. A window taller than it is wide may wrap, unless the row is `data-strip="one"`.
- A board or a picture always fits, with nothing cut off. Only long lists scroll.
- The tray at the bottom slides away (`initTray` in index.html). Windows end above its `--low` strip whether it's open or not. Menus hung off a button in it must call `openTray(true)` first (`openPop` does). In a test, click tray buttons with `page.click`, which brings the tray back first.

## Parts that are already made (`base.css`)
- `.btn`, with `.primary` (one per tool), `.sm`, `.ghost`, `.danger`, or `aria-pressed="true"`
- `.seg` (choose one; `button.on`), `.switch.on`, `.field`, `.opt-row`, `.check-row`, `.pill`, `.tag`, `.x` (remove)
- `.empty`: icon, bold line, sentence, button. Every tool needs one that says what to do next
- `.big-tool` and `.big-list` (`.wide`): lists of students that go into columns and scroll, with `.nm` for each name. They grow to fit the window by themselves
- `.wheel-wrap`, `.wheel-pointer`, `canvas.wheel`; `.menu`, `.menu-row`; `.modal-overlay`, `.modal`, `.modal-head`, `.modal-body`, `.modal-foot`
- Icons: `I('pencil')`, `tile('dice')`. No emoji for buttons or headings. Emoji a teacher picks as their own content stay.

## Making it fill the window
1. Put `body.dataset.nofit='1'` at the start of your build function (unless `APPS` already says `nofit:true`). The window then stops shrinking your tool to fit.
2. Make the outer element `height:100%; display:flex; flex-direction:column; container-type:size`.
3. The thing the class looks at gets `flex:1; min-height:0` and grows with `cqw`/`cqh`. The controls sit below at a fixed size.
4. Use `@container` rules for narrow and short windows, never `@media`: a small window on a big board matters as much as a phone. Hide the least-used controls first, and put every control you hide in the three-dot menu with `win.moreMenu = () => hiddenRows(body, [['[data-edit]','pencil','Edit list']])` (Name picker does this).

## The three-dot menu and the tips
- Seldom-used options go in the window's menu: `win.moreMenu = () => element` (Timer keeps its sound there).
- Your tool's help is `GUIDES.<id>` at the end of its file. Update the words if a button changes name.

## Movement
Paper being placed: short, a little overshoot, once. Ask `still()` before anything that moves from JavaScript. CSS animations are switched off for you. `party(element)` is the confetti, for a real moment only.

## Keep
- Every feature, and every saved value with the same name and shape. `Store.set` keys don't change. Nothing new is collected.
- `refreshOpen(['id'])` rebuilds your tool at any time (another class, a new name). Keep anything that must survive on `win`, as Name picker does with `win.names`. Stop timers and the microphone when the window closes.
- Escape every typed word with `esc()`. No names in logs or crash reports. Students never see a feedback button.

## Before you say it's done
Look at it with 28 names (one like "Persephone-Rose X"), and with none, at 1536×695, 1920×1080, 1180×820, 820×1180 and 390×844. Then a 300×260 window, full screen, Dusk, the dyslexia font, "Huge" names and the calm screen. Nothing cut off, nothing overlapping, tap targets 44 px or more, no scaling (`.win-scale` gone). Then `npm test`.

## Adding another colour set later
Add one `[data-theme="…"]` block in `theme.css` and one line in `THEMES` in `look.js`. Never rename a key: teachers have them saved. Rockpool, ready to paste:

```css
[data-theme="rockpool"]{
  --violet:#5bd6c4; --coral:#ff9f90; --green:#aadd6c; --yellow:#f8d26a; --orange:#ffb57c; --blue:#93c8ff; --grey:#bfdcd8;
  --onc:#082a30; --paper:#fbfffd; --ink:#0b2f35; --soft:#40636a; --line:#cfe4e0;
  --sky:#a6e3d8; --sky2:#dcf6ef; --hill1:#ffb59f; --hill2:#ff8f7e; --hill3:#f8d98a; --now:#f8d26a;
}
```
