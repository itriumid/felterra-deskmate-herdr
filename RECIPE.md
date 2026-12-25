# Felterra: Deskmate for Herdr

Tompel, the felt cat from Felterra: Deskmate, moves into Herdr. The window becomes a pixel-art desk:
a bar along the top, your terminals in the middle, and a dock along the bottom where your spaces and
tabs sit as tiles. Tompel lives on the dock's ledge. He watches your agents instead of your typing:
he knits while they work, walks to the space that needs you, sits up pleased when an agent finishes,
naps when nothing runs, and keeps notes of what happened while you looked away. Click him to pet
him. Six small games pass the wait.

![Felterra: Deskmate for Herdr](preview.png)

## What you see

Top to bottom, in one column, in the Itrium Pixel font at 16.5 px with 20 px lines, in two themes
(dark and light) built from Itrium's Rhodonite palette. Six more, Catppuccin Mocha, Macchiato and
Frappé, each with Latte for light, are in Herdr's theme picker; everything below takes its colors
from the theme, so it follows whichever is picked:

- **The top bar** (34 px, the `chrome` color, a 2 px `border` line under it; dragging it moves the
  window). Left: 78 px for the macOS window buttons (4 px in full screen), then the menu item "•
  Deskmate" (the mark in the accent's line color), then where you are, "space › tab", in `muted`,
  cut with an ellipsis; a tab Herdr only numbered is shown by its folder, as on the dock. Right: the
  agent board, only the statuses that have agents ("• 2 working", "! 1 needs you", "✓ 1 done", each
  glyph in its status color), then "Focus 12m" after a 6 px `accent` dot while a focus timer runs
  (or "Break time" when it has rung; nothing when there's no timer), "Do not disturb" when it's on,
  the meters, a sun (`working`) or a moon (`foreground`) in 2 px cells for the light and dark
  switch, the date ("Sat 12 Dec", `muted`) and the time ("1:26 PM"). The minutes and the time get
  the room their widest digits need, so a "1" moves nothing. Every part but the menu has a switch in
  the settings.
- **The meters** (macOS only, each off until switched on), in this order: "CPU", "GPU", "Memory",
  the network, "Storage" and "Battery", the label in `muted` and the number ("23%") in `foreground`,
  right-aligned in a slot as wide as "!100%" ("100%" for the battery). As bars, a 30 × 10 bar with a
  2 px `muted` outline sits between them, filled in `accent` to the percent; the battery's has a nub
  at its right end. A meter at 90% or more, memory under "high" or "critical" pressure, or a battery
  at 20% or less that isn't charging, turns its number and fill `blocked` and puts a "!" before the
  number ("!93%"), so a warning doesn't rest on color alone. The GPU meter hides on a Mac whose
  graphics don't report a load, the battery on one without a battery. Each has a tooltip: "The
  processors are 8% busy · 10 Performance and 4 Efficiency cores", "The graphics processor is 12%
  busy · 1.2 GB of memory in use", "8.4 GB of 17 GB in use · apps 5.1 GB, wired 2.0 GB, compressed
  1.3 GB · pressure normal · no swap", "300 GB of 494 GB used", "On battery, 5:39 left".
- **The battery meter** says its state in its label, with a mark before it drawn in 2 px cells on a
  5 × 7 grid: "Battery" and no mark on the battery; "Charging" and a bolt (`working`); "Charged" and
  a check (`done`); "On hold" and two bars (`muted`) when it's plugged in and macOS has paused the
  charge; "Not charging" and a cross (`muted`) when it's plugged in and gaining nothing. `pmset`
  says "AC attached; not charging" for the last two alike, so the level tells them apart: 70% or
  more is a hold, since macOS's lowest charge limit is 80% and it lets the level sag a little under
  that.
- **The network meter** shows "Down 340 KB/s Up 12 KB/s", each speed right-aligned in a slot as wide
  as "888 KB/s" so the bar doesn't shift, or, with "Network as" set to the kite, only the kite. The
  kite is drawn from divs in 2 px cells on a 12 × 14 grid: online it flies, a diamond in `muted`
  with a two-frame waving tail and its string in `dim` running down to the bottom left; offline
  (always, whatever "Network as" says) its string has snapped and it lies on the ground, nose first,
  in `blocked`. The two shapes differ, so neither rests on its color alone. Its tooltip reads
  "Online through en0", with the speeds' totals when they're shown ("12 MB down, 2.1 MB up since the
  speeds were switched on"), or "Offline: this Mac has no route to a network". A screen reader hears
  "Online through en0" or "Offline".
- **Animations** (one switch, on as it starts, for everything but the games): Tompel knits,
  breathes, walks and has his antics, a waiting tile wobbles and its "!" pulses; the kite bobs 2 px
  every 1.8 s and drifts 2 px every 2.6 s, its string following by its share of the way up, its tail
  waving; it falls in 700 ms going offline and rises coming back, and lying offline the wind now and
  then lifts it. Meter bars slide to each new reading (400 ms), a charging battery's bolt and fill
  pulse, and the focus timer's dot pulses. Off, or while macOS's Reduce Motion is on, each holds its
  first frame, he doesn't walk but is simply there, and the antics wait.
- **The desk** (padding 10 × 12, the `canvas` color): the shown tab's panes, 10 px apart, square
  corners, a 2 px `border` outline and a 2 px `ring` outline on the focused one; unfocused panes are
  veiled at 0.25. Each pane has a 28 px title bar, always shown: the program's icon and title
  ("program — title", or the folder with `~` for home), its branch, and four 22 px buttons drawn in
  pixels in the bar's text color: split right (a 14 × 12 window with a 2 px outline and a line down
  its middle), split down (a line across it), zoom (a thick title bar) and close (the font's ×). The
  focused pane's bar is `accent` pink with `accent_foreground` text and Tompel's head (28 × 21)
  before the buttons; the others are `raised` and `muted`. A lone pane keeps its frame.
- **The dock** (128 px; 112 or 168 by the size option, on `canvas`): a 2 px `border` ledge, and on
  it one row of 30 px tiles, 6 px apart, from 10 px in. First the spaces, each a pixel panel (2 px
  outline, a 1 px highlight inside its top edge, a hard 2 px shadow down and right): its status
  glyph and its name. The shown space is `accent` pink with `accent_foreground` text. Then a "+
  Space" tile, which makes a space. Then the shown space's tabs, flat: glyph, name and branch
  (`muted`; the branch of the tab's focused pane, else of its first pane that has one, left out when
  it matches the name), the active one on `selected` with a 2 px pink underline. A tab Herdr only
  numbered ("3") is shown by the folder of its focused pane, else its first pane's
  ("felterra-deskmate-herdr", "~" for home), following it as you move about; a tab you named keeps
  its name. Then a "+ Tab" tile. What doesn't fit goes behind an "N more" tile; on a window under
  900 px the names shorten first, branches go, and both new tiles are only a "+". At the right end,
  "Games" and "Notes" tiles, alike in width. A tile is as wide as its words with 8 px either side,
  and changes shade under the pointer. Tompel sits on the ledge above the tiles, 76 px tall (57 or
  114 by the size option), facing left unless he walked right.
- **His balloon**, when he speaks: a pixel panel beside him on the same ledge (to his right when
  he's in the left half), with a tail pointing at him, never over your work. It's as wide as its
  words need on two lines, 400 px of them at most, with its two buttons beside them; without the
  room for that, one line with the buttons underneath.

On a tall screen the same column stands up: here a 1080 × 1920 display with the panes split down.
"Where you are" ends in an ellipsis to leave the meters their room, and the dock stays one row.

![Felterra: Deskmate for Herdr on a tall screen](preview-tall.png)

## How it behaves

Tompel decides from the agents, the time and the settings, in this order:

1. **Do not disturb**: he curls up asleep in the far right corner, breathing (3.6 s a breath), and
   says nothing. Everything still goes in his notes.
2. **An agent is blocked** (needs you) and isn't the one you're looking at: he walks to its space's
   tile, alert, and his balloon says "claude in Itrium › Website is waiting for you." with "Take me
   there" and "Not now". The oldest waiting agent comes first. If "gets louder" is on, after 2
   minutes he turns grumpy, meows once and says it's "still waiting"; after 10 he swats, hops on the
   spot and the tile wobbles. Its glyph ("!") pulses. The dock icon's badge counts the blocked
   agents.
3. **An agent finished** while you weren't looking: he walks to its tile, pleased, and says it
   finished, with "Show me" and "Thanks". Looking at it or waving it away ends that; a dismissal
   lasts only while the agent stays in that state.
4. **Agents are working**: he sits by the shown space and knits: a ball of red yarn at his feet, its
   strand running up to a swatch on two needles, his paws going back and forth, faster the more are
   busy (900 ms a stitch for one, 110 ms quicker for each more, down to 350 ms).
5. **Agents are open but idle**: he rests by the shown space, blinking. With idle antics on, every 5
   seconds there's a 22% chance of an antic, never the same one twice running: washing (licking a
   paw between licks), yawning, looking left, right or down, kneading, stretching, watching a bird
   go by, chasing his tail with his eyes, or dozing off, each for 1.4 to 4.4 seconds.
6. **Nothing runs**: he naps, curled up.

He walks at 0.32 px a millisecond in four steps of 110 ms each (legs out, under, in, under), and
faces the way he walks. He never does anything to your work on his own.

- **Balloons**: "When you're needed" (the default) shows the blocked and finished ones; "For
  everything" also shows each change (an agent got to work, finished, left) for 5 seconds; "Never"
  leaves body language and notes. Agent notifications from Herdr close at once, because he already
  says so; other notifications (errors, updates) show as Deskmate-style cards that run their action
  when clicked.
- **Clicking Tompel** pets him at once: he purrs aloud and kneads, purrs, headbutts, bleps or gives
  you a high five, for about two seconds, never the same one twice running.
- **Right-clicking Tompel** opens his menu: "Focus for 15 minutes", "… 25 …" and "… 50 minutes" (or
  "Stop the focus timer (12 minutes left)" while one runs, or "Back from my break" once it has
  rung), "What did I miss?" (his notes), "Do not disturb" (or "Wake Tompel up") and "Settings…".
- **The top bar menu** ("• Deskmate"): new space, new tab, the six games, Tompel's notes, do not
  disturb, Settings… (Herdr's Look section) and Other layouts. The board's items go to the next
  agent in that state, wrapping. The sun or moon switches the appearance by writing `appearance` to
  Herdr's `settings.json`; right-click lets it follow the system again.
- **Menus and the confirmation take the keyboard** when they open: Up and Down move and Enter
  chooses in a menu, on the same highlighted row the pointer moves; in the confirmation Left, Right
  or Tab move between its two buttons, Enter presses the outlined one and Escape keeps things as
  they are.
- **The top bar's settings** (in Settings › Look, after Tompel's and "Animations", in the order the
  parts appear): a switch each for where you are, the agent board, the focus timer, the light and
  dark switch, the date and the time (all on), and for the processor, graphics, memory, network,
  storage and battery meters (all off); the date as "Sat 12 Dec", "12 Dec" or "2026-12-12"; the time
  as "1:34 PM" or "13:34", which Tompel's notes follow too; the network as speeds or the kite;
  meters as text or bars; and how often the processor, graphics, memory and network refresh (1, 2, 5
  or 15 seconds; 5 to start). The battery refreshes every 10 seconds, storage once a minute. Meters
  read only while the window is on screen, and one read at a time each.
- **Focus**: 15, 25 or 50 minutes, from his menu. When it rings he chirps, yawns, notes it, and his
  balloon says to stretch, drink some water and look out a window, with "Taking a break" and "5 more
  minutes".
- **Tiles**: click to show; double-click to rename; right-click for a new one, to rename or to
  close. "+ Space" makes a space and "+ Tab" a tab in the shown one.
- **Closing**: with "asks before" on "Ending a program" (the default), closing a pane, tab or space
  where a program still runs opens Tompel's confirmation (his picture, "Close claude?", "It's still
  running in ~/app. Closing ends it."); "Any close" always asks; "Nothing" never does. After a close
  he strikes a quick swat on the dock, so you see it was him.
- **Notes**: a 460 × 380 window, newest first, under "Today", "Yesterday" or the date, at most 50,
  kept across restarts in Herdr's shared state: "claude in Itrium needed you.", "… finished.", "…
  got to work.", "… left.", "25 minutes of focus done." A note about an agent that's still open ends
  in "›", and a click goes to it. The window takes the keyboard when it opens: Up and Down move
  between those notes, Enter goes to the outlined one's agent and Escape closes the window. "Clear"
  shows only when there are notes.
- **Games**, each in its own frameless window, listed by the dock's Games tile with a line about
  each and your best score, which outlasts a restart: Peat Patrol (find the smoldering peat, dam the
  drains; 316 × 390), Firefly Catch (thirty seconds of a moonlit night, in either theme; the
  fireflies fly home when an agent finishes or needs you; 420 × 330), Rooftop Hop (hop the bamboo
  poles over the village at dusk, each one cleared lighting a firefly; 420 × 380), Market Day (trade
  cards of fish, yarn, bells and paws one up or one down to clear seven stalls; 610 × 402), Harvest
  Watch (type the word a pest carries to shoo it off the rice terraces: crows, then monkeys that
  zigzag, then a boar each right letter pushes back; three pests at the granary end the day, and so
  does an agent finishing or needing you; 520 × 420) and The Elder's Machine (a pinball table with
  the Great Tiger as a bumper, more surprised with every hit; spell T-O-M-P-E-L; 360 × 560). A game
  ticks only while it's played.

## Built from

- **The layout**, `layouts/deskmate.json`: a column with no title bar, window buttons at [12, 10],
  themes `deskmate` and `deskmate-light`, the UI font "Itrium Pixel", terminal padding [10, 6],
  `toast: "deskmate"`, `background: "canvas"`. Three blocks: `topbar` (34 px, mod `deskmate` role
  `topbar`, `window_drag`), `desk` (the active tab, with the pane settings and a 28 px header from
  role `pane`) and `dock` (128 px, role `dock`). Its options are `balloons`, `escalate`, `confirm`,
  `antics`, `sounds`, `size` (which also sets the dock's height) and `animations`, then the top
  bar's.
- **One mod**, `mods/deskmate`, with `mod.json` `{ "place": "none" }`. `main.js` picks a role from
  `props.role`: `topbar`, `dock`, `pane`, `confirm` (a dialog), `notes` (a window), `menu` (a popup)
  and `game` (a window, `props.game`); a call with a `title` and no role is a Herdr notification
  (`toast.js`).
- **Tompel's decisions** live in `tompel.js` (`decide`, `changes`, `line`, `closing`, and the
  `ANTICS` and `PETS` he picks from with `pick`), free of `herdr` and `gpui-kit` imports, so
  `npm test` runs them under plain Node. `dock.js` draws what `decide` returns. `labels.js`
  (`tabLabel`) names the numbered tabs by folder, for the dock, the top bar and the close
  confirmation. `text.js` measures, cuts and wraps words with the font's own advances, and
  `layout.js` sizes the tiles and the balloon from them. `kit.js` holds the pixel panel, buttons,
  status glyphs, sounds, notes, best scores, do not disturb, the focus timer and `moving()`, which
  everything animated asks first.
- **`herdr` functions**: `agents`, `spaces`, `panes` (each tab's branch, and the folder that names a
  numbered tab), `run` (`agent.focus`, `space.*`, `tab.*`, `pane.split`, `pane.zoom`, `pane.close`,
  `app.settings`, `layout.switch`), `openOverlay`, `closeOverlay`, `shared` and `setShared` (keys
  `deskmate.notes`, `deskmate.quiet`, `deskmate.dismissed`, `deskmate.timer`, `deskmate.pet`,
  `deskmate.did`, `deskmate.best`, `deskmate.still`), `exec` (the meters and Reduce Motion),
  `setBadge`, `playSound` (Tompel's own three), `theme`, `settings`, `layoutOptions`, `props`,
  `window`, `home`, `appHome`, `readTextFile`, `writeTextFile` and `checking`.
- **What it touches outside its folder**: it reads and writes `settings.json` in Herdr's home, only
  the `appearance` key, when you switch light and dark. The top bar's meters, each only when
  switched on, run macOS's `iostat -n 0 -c 2 -w 1` and, once, `sysctl` for the cores (processor),
  `ioreg -r -d 1 -w 0 -c IOAccelerator` (graphics), `vm_stat`, `sysctl -n hw.memsize` and
  `sysctl kern.memorystatus_vm_pressure_level vm.swapusage` (memory), `route -n get default` and,
  for the speeds, `netstat -ibn -I <interface>` (network), `df -k /System/Volumes/Data` (storage)
  and `pmset -g batt` (battery). While animations are on,
  `defaults read com.apple.Accessibility ReduceMotionEnabled` runs every 10 seconds, since Herdr
  doesn't tell mods about Reduce Motion. It contacts no server (the network meter asks only the Mac
  whether it has a route, so a dead router or a sign-in page still counts as online), and it reads
  no terminal contents or keystrokes; it does read each terminal's folder and branch.
- **The meters' arithmetic** lives in `system.js` (`parseCpu`, `parseCores`, `parseGpu`,
  `parseMemory`, `parseMemoryPressure`, `parseRoute`, `parseTraffic`, `stepNetwork`, `amount`,
  `parseStorage`, `parseBattery`, `describeBattery`, `batteryLow`, `parseReduceMotion`,
  `formatClock`, `formatDate`, `dayName`), free of `herdr` imports, so `npm test` runs it on
  recorded output. The processor's load is 100 less the idle share of `iostat`'s second sample (the
  first counts from boot); the graphics load is the busiest accelerator's "Device Utilization %".
  Memory used is app memory (anonymous pages less purgeable ones) plus wired memory plus what the
  compressor occupies, as Activity Monitor counts it; pressure levels 1, 2 and 4 are normal, high
  and critical. The network is online when there's a default route; its speeds are the change in the
  interface's byte counters (the `Link#` row, read from the right) over the time between reads, and
  nothing when the interface changed. Storage used is the disk's size less what's free for all its
  volumes, as Finder counts it.
- **Art**: Tompel's 33 poses as PNGs in `img/tompel/` (each with a right-facing `-r` copy): alert,
  bird-left, bird-right, blep, blink, doze, doze-off, grumpy, happy, headbutt, high-five, knead,
  knead-right, knit-left, knit-right, lick-paw, look-down, look-left, look-right, purr, purr-sway,
  rest, sleep, sleep-breath, stretch, swat, tail-left, tail-right, walk-in, walk-out, walk-under,
  wash and yawn, drawn by `tools/render-tompel.mjs` from Felterra: Deskmate's sprites. The knitting
  (needles, swatch, strand and red yarn) is painted over his paws there, in the sprites' own colors;
  the walking, stretching and sleeping bodies come from `tools/tompel-bodies.mjs`.
  `img/tompel/small/` has every pose again from the sprites' small drawing, for 57 px and under, and
  `head.png` is his head for the title bars. The sun, the moon and the games' pieces are rows of
  characters in `art.js`, `games/art.js` and `games/harvest-art.js`, drawn as divs. His meow, chirp
  and purr, `sounds/*.mp3`, are synthesized by `tools/build-sounds.mjs`. The font,
  `fonts/ItriumPixel.ttf`, and its advances, `metrics.js`, come from `tools/build-font.mjs`; the
  themes and `palette.js` from `tools/build-themes.mjs` and `@itrium/palettes`: a dark and a light
  theme for each of its palettes, from its interface tokens and its `PALETTE_CODE_COLORS` (the
  sixteen terminal colors; yellow, red, green and bright black are the working, blocked, done and
  idle colors). A selected row and the light canvas are the accent tinted into the surface, as far
  as text still reads on it. `palette.js` keys each theme's accent line by "scheme:accent", since a
  mod sees only the theme's colors.

## Watch out

- **Lay the tiles out by hand.** The dock measures every tile with the font's own advances so it
  knows where each tile's middle is and Tompel can walk there; flexbox can't tell it.
- **Herdr's `exec` returns only when the program ends**, so no meter streams. `iostat` waits at
  least a second for its second sample, which is why "1 second" is the fastest refresh. Check every
  250 ms whether a meter is due, so a 1-second refresh isn't pushed to 2.
- **Kites and bars from divs**: with no symbol for a kite in the font, it's 2 px cells. Keep its
  tail inside the body that moves, or it runs ahead of a falling kite; and a `.transition()` needs a
  stable `.id()` to animate between renders.
- **Two-frame loops**: draw both frames and swing their opacity far past 0 and 1 in opposite
  directions, so only one shows at a time. With the first frame always drawn, its edges show beside
  the second.
- **Itrium Pixel's "•" is a solid square.** Rounded off at that size, a dot has the same shape as
  "+", so an agent at work beside a "+" tile read as another button.
- **Tompel's sizes are 57, 76 and 114 px** so he's sharp on a Retina screen: each of his pixels is
  then exactly 3 (of the small drawing), 2 or 3 screen pixels. Anything between them blurs.
- **Reduce Motion doesn't reach mods.** `defaults read com.apple.Accessibility ReduceMotionEnabled`
  answers 0 or 1, and says it could not find the key on a Mac where it was never set; take that as
  off. Any other failure settles nothing, so keep the last answer.
- **Itrium Pixel has no box-drawing shapes.** Characters like ▯ or □ fall back to boxes, so draw
  icons from divs.
- **Text sizes are multiples of the font's 11 px art** (16.5 and 33), so its pixels land on whole
  screen pixels on a Retina screen and stay sharp.
- **Guard timers and side effects with `checking()`**: `herdr-app check` runs `init()`.
- **`toLocaleTimeString` ignores its options** in Herdr's runtime; the clock spells the time out.
- **A remote agent can arrive with `since: null`** from an older core. The time Deskmate first saw
  that state stands in, so waits still add up and a later wait gets its own key.
- **Herdr doesn't notice a save through a link.** After `./tools/install.sh` links the files, reload
  by touching the link: `touch -h ~/.config/herdr-app/mods/deskmate`.
- **Sounds**: `playSound` takes an MP3's path from Herdr's home. Keep them short and quiet; the purr
  is so low that it needs a higher peak than the others to be heard at all.
- **Names, rules and art in the games are original.** Jogiboy is a villager, never a pet; "the
  Elder" is capitalized.
- **Light mode**: pastel pink is too faint for a line on a light background, so lines and underlines
  use Rhodonite's accent edge (`#C46475`); text on the deep status fills is white on light and
  graphite on dark.

## Done when

- `herdr-app check mods/deskmate` passes and `herdr-app status` lists no errors.
- `npm test` passes.
- `herdr-app do layout.switch '{"name":"deskmate"}'` shows the top bar, the desk and the dock, in
  both themes, and `ctrl-shift-l` switches back.
- With an agent working, the board says "1 working" and Tompel knits by the shown space, his paws
  alternating.
- An agent that needs you in another space sends him to its tile with a balloon; "Take me there"
  shows it; after 2 minutes he meows once, after 10 he swats and the tile wobbles.
- An agent that finishes elsewhere makes him walk over, pleased, and adds a line to his notes.
- With no agents he naps; with do not disturb he curls up in the corner and only takes notes.
- Clicking him pets him, a different way than last time; right-clicking opens his menu, and "Focus
  for 25 minutes" there starts "Focus 25m" in the top bar.
- A new, unnamed tab shows its folder on the dock and in the top bar, and changes when its terminal
  moves to another folder.
- With every top bar switch off, only the menu shows; with the meters on, their numbers match
  Activity Monitor and Finder within a few percent, and switching one off stops its tool.
- With the network as the kite, turning Wi-Fi off makes it fall and go rose (with animations on, it
  falls over 700 ms), and turning it back on raises it.
- With macOS's Reduce Motion on, nothing moves within 10 seconds but a game you're playing.
- Closing a pane that runs a program asks first, and each of the six games opens and plays.
