# Felterra: Deskmate for Herdr

Tompel, the felt cat from Felterra: Deskmate, moves into Herdr. The window becomes a pixel-art desk:
a bar along the top, your terminals in the middle, and a dock along the bottom where your spaces
and tabs sit as tiles. Tompel lives on the dock's ledge. He watches your agents instead of your
typing: he walks to the space that needs you, sits up pleased when an agent finishes, naps when
nothing runs, and keeps notes of what happened while you looked away. Five small games pass the
wait.

![Felterra: Deskmate for Herdr](preview.png)

## What you see

Top to bottom, in one column, in the Itrium Pixel font at 16.5 px with 20 px lines, in two themes
(dark and light) built from Itrium's Rhodonite palette. Six more, Catppuccin Mocha, Macchiato and
Frappé, each with Latte for light, are in Herdr's theme picker; everything below takes its colors
from the theme, so it follows whichever is picked:

- **The top bar** (34 px, the `chrome` color, a 2 px `border` line under it; dragging it moves the
  window). Left: 78 px for the macOS window buttons (4 px in full screen), then the menu item
  "• Deskmate" (the dot in `accent`), then where you are, "space › tab", in `muted`, cut with an
  ellipsis. Right: the agent board, only the statuses that have agents ("• 2 working",
  "! 1 need you", "✓ 1 done", each glyph in its status color), then "Focus" (or "Focus 12m" while
  the timer runs, or "Break time"), "Do not disturb" when it's on, the meters, "Dark" or "Light",
  the date ("Sat 12 Dec", `muted`) and the time ("1:26 PM"). Every part but the menu has a switch
  in the settings.
- **The meters** (macOS only, each off until switched on), in this order: "CPU", "Memory",
  "Storage" and "Battery" ("Charging" while it charges), the label in `muted` and the number
  ("23%") in `foreground`. As bars, a 30 × 10 bar with a 2 px `muted` outline sits between them,
  filled in `accent` to the percent. A meter at 90% or more, or a battery at 20% or less off the
  charger, turns its number and fill `blocked`. Each has a tooltip: "8.4 GB of 17 GB in use",
  "300 GB of 494 GB used", "On battery, 5:39 left", "The processors are 8% busy".
- **The desk** (padding 10 × 12, the `canvas` color): the shown tab's panes, 10 px apart, square
  corners, a 2 px `border` outline and a 2 px `ring` outline on the focused one; unfocused panes are
  veiled at 0.25. Each pane has a 28 px title bar, always shown: the program's icon and title
  ("program — title", or the folder with `~` for home), its branch, and four 22 px buttons drawn in
  pixels in the bar's text color: split right (a 14 × 12 window with a 2 px outline and a line down
  its middle), split down (a line across it), zoom (a thick title bar) and close (the font's ×). The focused pane's bar is `accent` pink with
  `accent_foreground` text and Tompel's head before the buttons; the others are `raised` and
  `muted`. A lone pane keeps its frame.
- **The dock** (128 px; 112 or 148 by the size option, on `canvas`): a 2 px `border` ledge, and on
  it one row of 30 px tiles, 6 px apart, from 10 px in. First the spaces, each a pixel panel (2 px
  outline, a 1 px highlight inside its top edge, a hard 2 px shadow down and right): its status
  glyph and its name. The shown space is `accent` pink with `accent_foreground` text. Then the
  shown space's tabs, flat: glyph, name and branch (`muted`; the branch of the tab's focused pane,
  else of its first pane that has one, left out when it matches the name), the active one on
  `selected` with a 2 px pink underline. Then a "+" tile. What doesn't fit goes behind an "N more"
  tile; on a window under 900 px the names shorten first and branches go. At
  the right end, "Games" and "Notes" buttons (64 px each). Tompel sits on the ledge above the
  tiles, 76 px tall (57 or 95 by the size option), facing left unless he walked right.
- **His balloon**, when he speaks: a pixel panel up to 420 px wide beside him on the same ledge
  (to his right when he's in the left half), never over your work, with two buttons.

## How it behaves

Tompel decides from the agents, the time and the settings, in this order:

1. **Do not disturb**: he curls up asleep in the far right corner and says nothing. Everything
   still goes in his notes.
2. **An agent is blocked** (needs you) and isn't the one you're looking at: he walks to its
   space's tile, alert, and his balloon says "claude in Itrium › Website is waiting for you." with
   "Take me there" and "Not now". The oldest waiting agent comes first. If "gets louder" is on,
   after 2 minutes he turns grumpy, meows once and says it's "still waiting"; after 10 he swats,
   hops on the spot and the tile wobbles. Its glyph ("!") pulses. The dock icon's badge counts
   the blocked agents.
3. **An agent finished** while you weren't looking: he walks to its tile, pleased, and says it
   finished, with "Show me" and "Thanks". Looking at it or waving it away ends that; a dismissal
   lasts only while the agent stays in that state.
4. **Agents are working**: he sits by the shown space and watches, eyes darting left and right,
   faster the more are busy (900 ms a glance for one, 110 ms quicker for each more, down to
   350 ms).
5. **Agents are open but idle**: he rests by the shown space, blinking. With idle antics on, every
   5 seconds there's a 22% chance of washing, yawning, looking left, right or down, or kneading
   for a second or two.
6. **Nothing runs**: he naps.

He walks at 0.32 px a millisecond with a stomping two-frame step and a 3 px bob, and faces the
way he walks. He never does anything to your work on his own.

- **Balloons**: "When you're needed" (the default) shows the blocked and finished ones; "For
  everything" also shows each change (an agent got to work, finished, left) for 5 seconds;
  "Never" leaves body language and notes. Agent notifications from Herdr close at once, because
  he already says so; other notifications (errors, updates) show as Deskmate-style cards that run
  their action when clicked.
- **Clicking Tompel**: a menu with "Pet Tompel" (he kneads), "What did I miss?" (his notes), "Do
  not disturb" and "Settings…".
- **The top bar menu** ("• Deskmate"): new space, new tab, the five games, Tompel's notes, do not
  disturb, Settings… (Herdr's Look section) and Other layouts. The board's items go to the next
  agent in that state, wrapping. "Dark" / "Light" switches the appearance by writing
  `appearance` to Herdr's `settings.json`; right-click lets it follow the system again.
- **The top bar's settings** (in Settings › Look, after Tompel's): a switch each for where you
  are, the agent board, the focus timer, the light and dark switch, the date and the time (all
  on), and for the processor, memory, storage and battery meters (all off); the date as
  "Sat 12 Dec", "12 Dec" or "2026-12-12"; the time as "1:34 PM" or "13:34", which Tompel's notes
  follow too; meters as text or bars; and how often the processor and memory refresh (2, 5 or 15
  seconds). Storage and the battery refresh once a minute. Meters read only while the window is
  on screen, and one read at a time each.
- **Focus**: 15, 25 or 50 minutes. When it rings he chirps, yawns, notes it, and his balloon says
  to stretch, drink some water and look out a window, with "Taking a break" and "5 more minutes".
- **Tiles**: click to show; double-click to rename; right-click to rename or close. "+" opens a
  tab.
- **Closing**: with "asks before" on "Ending a program" (the default), closing a pane, tab or
  space where a program still runs opens Tompel's confirmation (his picture, "Close claude?",
  "It's still running in ~/app. Closing ends it."); "Any close" always asks; "Nothing" never
  does. After a close he strikes a quick swat on the dock, so you see it was him.
- **Notes**: a 460 × 380 window, newest first, at most 50, kept across restarts in Herdr's
  shared state: "claude in Itrium needed you.", "… finished.", "… got to work.", "… left.",
  "25 minutes of focus done."
- **Games**, each in its own frameless window: Peat Patrol (find the smoldering peat, dam the
  drains; 316 × 360), Firefly Catch (thirty seconds; the fireflies fly home when an agent finishes
  or needs you; 420 × 330), Rooftop Hop (hop the bamboo poles over the village at dusk; 420 ×
  380), Market Day (trade cards one up or one down to clear seven stalls; 610 × 500) and The
  Elder's Machine (a pinball table with the Great Tiger as a bumper; spell T-O-M-P-E-L; 360 ×
  560). A game ticks only while it's played.

## Built from

- **The layout**, `layouts/deskmate.json`: a column with no title bar, window buttons at
  [12, 10], themes `deskmate` and `deskmate-light`, the UI font "Itrium Pixel", terminal padding
  [10, 6], `toast: "deskmate"`, `background: "canvas"`. Three blocks: `topbar` (34 px, mod
  `deskmate` role `topbar`, `window_drag`), `desk` (the active tab, with the pane settings and a
  28 px header from role `pane`) and `dock` (128 px, role `dock`). Its options are `balloons`,
  `escalate`, `confirm`, `antics`, `sounds` and `size`; `size` also sets the dock's height.
- **One mod**, `mods/deskmate`, with `mod.json` `{ "place": "none" }`. `main.js` picks a role from
  `props.role`: `topbar`, `dock`, `pane`, `confirm` (a dialog), `notes` (a window), `menu` (a
  popup) and `game` (a window, `props.game`); a call with a `title` and no role is a Herdr
  notification (`toast.js`).
- **Tompel's decisions** live in `tompel.js` (`decide`, `changes`, `line`, `closing`), free of
  `herdr` and `gpui-kit` imports, so `npm test` runs them under plain Node. `dock.js` draws what
  `decide` returns. `kit.js` holds the font measuring, the pixel panel, buttons, status glyphs,
  sounds, notes, do not disturb and the focus timer.
- **`herdr` functions**: `agents`, `spaces`, `panes`, `run` (`agent.focus`, `space.*`, `tab.*`,
  `pane.split`, `pane.zoom`, `pane.close`, `app.settings`, `layout.switch`), `openOverlay`,
  `closeOverlay`, `shared` and `setShared` (keys `deskmate.notes`, `deskmate.quiet`,
  `deskmate.dismissed`, `deskmate.timer`, `deskmate.pet`, `deskmate.did`), `exec` (the meters
  only), `setBadge`,
  `playSound` (Herdr's own `blocked` and `done` sounds), `theme`, `settings`, `layoutOptions`,
  `props`, `window`, `home`, `appHome`, `readTextFile`, `writeTextFile` and `checking`.
- **What it touches outside its folder**: it reads and writes `settings.json` in Herdr's home,
  only the `appearance` key, when you switch light and dark. The top bar's meters, each only
  when switched on, run macOS's `top -l 2 -n 0 -s 1` (processor), `vm_stat` and
  `sysctl -n hw.memsize` (memory), `df -k /System/Volumes/Data` (storage) and `pmset -g batt`
  (battery). It reaches no network and reads no terminal contents or keystrokes.
- **The meters' arithmetic** lives in `system.js` (`parseCpu`, `parseMemory`, `parseStorage`,
  `parseBattery`, `formatClock`, `formatDate`), free of `herdr` imports, so `npm test` runs it on
  recorded output. Memory used is app memory (anonymous pages less purgeable ones) plus wired
  memory plus what the compressor occupies, as Activity Monitor counts it; storage used is the
  disk's size less what's free for all its volumes, as Finder counts it; the processor's load is
  100 less the idle share of `top`'s second sample (the first counts from boot).
- **Art**: Tompel's 18 poses as PNGs in `img/tompel/` (each with a right-facing `-r` copy):
  alert, blink, grumpy, happy, knead, look-down, look-left, look-right, rest, sleep, stomp-left,
  stomp-right, swat, wash, watch-left, watch-right and yawn, drawn by `tools/render-tompel.mjs`
  from Felterra: Deskmate's sprites. The font, `fonts/ItriumPixel.ttf`, and its advances,
  `metrics.js`, come from `tools/build-font.mjs`; the themes and `palette.js` from
  `tools/build-themes.mjs` and `@itrium/palettes`: a dark and a light theme for each of its
  palettes, from its interface tokens and its `PALETTE_CODE_COLORS` (the sixteen terminal colors;
  yellow, red, green and bright black are the working, blocked, done and idle colors). A
  selected row and the light canvas are the accent tinted into the surface, as far as text still
  reads on it. `palette.js` keys each theme's accent line by "scheme:accent", since a mod sees
  only the theme's colors.

## Watch out

- **Lay the tiles out by hand.** The dock measures every tile with the font's own advances so it
  knows where each tile's middle is and Tompel can walk there; flexbox can't tell it.
- **Two-frame loops**: draw both frames and swing their opacity far past 0 and 1 in opposite
  directions, so only one shows at a time. With the first frame always drawn, its edges show
  beside the second.
- **Itrium Pixel has no box-drawing shapes.** Characters like ▯ or □ fall back to boxes, so draw
  icons from divs.
- **Text sizes are multiples of the font's 11 px art** (16.5 and 33), so its pixels land on whole
  screen pixels on a Retina screen and stay sharp.
- **Guard timers and side effects with `checking()`**: `herdr-app check` runs `init()`.
- **`toLocaleTimeString` ignores its options** in Herdr's runtime; the clock spells the time out.
- **A remote agent can arrive with `since: null`** from an older core. The time Deskmate first saw
  that state stands in, so waits still add up and a later wait gets its own key.
- **Herdr doesn't notice a save through a link.** After `./tools/install.sh` links the files,
  reload by touching the link: `touch -h ~/.config/herdr-app/mods/deskmate`.
- **Sounds**: there are no recordings yet; the meow and chirp borrow Herdr's `blocked` and `done`
  sounds.
- **Names, rules and art in the games are original.** Jogiboy is a villager, never a pet; "the
  Elder" is capitalized.
- **Light mode**: pastel pink is too faint for a line on a light background, so lines and
  underlines use Rhodonite's accent edge (`#C46475`); text on the deep status fills is white on
  light and graphite on dark.

## Done when

- `herdr-app check mods/deskmate` passes and `herdr-app status` lists no errors.
- `npm test` passes.
- `herdr-app do layout.switch '{"name":"deskmate"}'` shows the top bar, the desk and the dock, in
  both themes, and `ctrl-shift-l` switches back.
- With an agent working, the board says "1 working" and Tompel watches by the shown space.
- An agent that needs you in another space sends him to its tile with a balloon; "Take me there"
  shows it; after 2 minutes he meows once, after 10 he swats and the tile wobbles.
- An agent that finishes elsewhere makes him walk over, pleased, and adds a line to his notes.
- With no agents he naps; with do not disturb he curls up in the corner and only takes notes.
- With every top bar switch off, only the menu shows; with the meters on, their numbers match
  Activity Monitor and Finder within a few percent, and switching one off stops its tool.
- Closing a pane that runs a program asks first, and each of the five games opens and plays.
