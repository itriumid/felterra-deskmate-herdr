# Felterra: Deskmate for Herdr

Tompel, from [Felterra: Tall Order](https://itrium.itch.io/felterra-tall-order), moves into
[Herdr](https://herdr.dev). Deskmate for Herdr is a layout and a mod: a top bar, a dock of your
spaces and tabs, pixel title bars on every terminal, and Tompel on the dock's ledge, keeping an eye
on your agents so you don't have to.

It's the bigger sibling of [Felterra: Deskmate](https://github.com/itriumid/felterra-deskmate),
the desktop companion. That one stomps along when you type; this one watches what your agents are
doing.

## What Tompel does

- **Knits while your agents work**, sitting by the space you're in with a ball of red yarn at his
  feet, his needles going faster the more of them are busy.
- **Walks to the space that needs you**, on his own four feet, when an agent is blocked, and gets
  louder the longer it waits: he looks up at once, meows after two minutes, and swats at the tile
  after ten (escalation can be switched off).
- **Sits up, pleased, when an agent finishes**, until you look at it or tell him thanks.
- **Speaks only when you're needed.** Balloons can also be set to always or never.
- **Asks before anything destructive**, like closing a terminal with something still running in it.
  That's configurable too.
- **Keeps notes** of everything that happened while you looked away: Tompel's notes, in the dock,
  under the day each happened. A note about an agent that's still open has an arrow; click it to go
  there.
- **Do not disturb** curls him up in the corner, asleep and breathing. Nothing pings; the notes
  still fill up.
- **A focus timer** in his menu (15, 25 or 50 minutes), counting down in the top bar while it
  runs. When it rings he yawns, stretches and suggests a break.
- **Idle antics** when nothing's going on: washing, stretching, kneading, watching a bird go by,
  chasing his tail with his eyes, dozing off. None of them ever touches your work.
- Click him to pet him, and he kneads, purrs, headbutts, bleps or gives you a high five, never the
  same twice running; right-click him for his menu.
- **Has a voice**: a meow, a chirp and a purr of his own, made from arithmetic, not recordings.

Everything happens the moment you ask for it; Tompel catches up afterward. He never slows you down.

## The games

Something to do while agents work, from the Games button in the dock or the Deskmate menu. Each
opens in its own small window, and your best scores stay when Herdr closes.

- **Peat Patrol**: the forest floor hides smoldering peat. Dig the safe ground, dam the drains.
- **Market Day**: a patience game in fish, yarn, bells and paws. Trade cards one up or one down
  until every stall is sold out.
- **Firefly Catch**: thirty seconds of fireflies on a moonlit night. If an agent finishes or needs
  you mid-game, the fireflies fly home and the game tells you why.
- **Rooftop Hop**: Tompel hops the bamboo poles across the village roofs at dusk. Every pole he
  clears lights a firefly.
- **Harvest Watch**: crows, monkeys and a wild boar cross the rice terraces toward the village
  granary, each carrying a word. Type the word to shoo the pest off before it takes a sack of rice.
- **The Elder's Machine**: the Elder's pinball table. The Great Tiger is a bumper; spell T-O-M-P-E-L
  at the shrine for a bonus.

## Settings

All in Herdr's Settings › Look while the layout is on, Tompel's first: balloons (when needed,
always, never), escalation, confirmations (only when something's running, always, never), idle
antics, sounds, and his size (small, medium, large). Light and dark switch from the sun or the moon
in the top bar; right-click it to follow the system again.

**Animations** is one switch for everything that moves: Tompel's knitting, breathing and walking,
the network's kite, meter bars, and marks that pulse. It starts on and follows macOS: with Reduce
Motion on in System Settings › Accessibility, everything holds still and Tompel is simply where he's
needed. The games aren't covered, as they only move when you open them.

It comes in Itrium's Rhodonite, and in Catppuccin Mocha, Macchiato and Frappé, each with Latte for
light mode. Pick one in Herdr's theme picker (Settings › Look); Tompel, the dock and the games follow
it. The Catppuccin colors are adapted where they'd be too faint to read, as `@itrium/palettes`
writes down.

The top bar is yours to arrange too. Each part of it but the menu can be switched off: where you
are, the agent board, the focus timer's countdown, the light and dark switch, the date and the time.
The date reads "Sat 12 Dec", "12 Dec" or "2026-12-12", the time "1:34 PM" or "13:34". On a Mac it
can also show the processor's and graphics' load, memory and storage in use, and the battery, as
text ("CPU 23%") or as small bars with the number, and the network's download and upload speeds.
Their tooltips say more: the processor's cores, what's holding the memory and how hard macOS is
working to find more, and how much the network has moved since its speeds were last switched on. The
network meter can show a kite instead of the speeds: online it flies, bobbing on the wind with its
tail waving, and offline its string snaps and it falls, nose first, in rose. Offline, the speeds
give way to the fallen kite too. The meter asks only the Mac, never a server, so a dead router or a
sign-in page still counts as online. The meters start switched off; the processor, graphics, memory
and network refresh every 1, 2, 5 or 15 seconds, the battery every 10 seconds and storage once a
minute, and only while the window is on screen. A meter nearly full, memory under pressure, no
network, or a battery at 20% that isn't charging turns rose. The battery says what it's doing, in
words and with a mark: "Charging" with a bolt, "Charged" with a check, "On hold" with two bars while
macOS pauses the charge to spare the battery, and "Not charging" with a cross when it's plugged in
but getting nothing, well below where macOS would pause.

Beside the spaces on the dock is a "+ Space" tile and beside the tabs a "+ Tab" one; right-click any
tile to rename or close it. The keyboard works in the menus and Tompel's notes (the arrows and
Enter) and when he asks before closing something (Left, Right or Tab, then Enter; Escape keeps it),
and the tiles, meters and buttons have names for a screen reader.

It works on tall screens as well as wide ones: the dock keeps to one row, the names shorten, and the
spaces and tabs that don't fit wait behind a "more" tile. The panes follow Herdr's own layout. A tab
Herdr only numbered is called after the folder its terminal is in, and follows it as you move about;
name the tab and your name stays.

## Light mode and terminal programs

The light theme's terminal colors are Rhodonite's, the same sixteen as the Rhodonite terminal
themes, and every one meant for text reads on the light background. White isn't one of them:
by convention it's a background shade on a light theme. A program that assumes a dark background
and draws its quiet text in white, often dimmed as well, all but disappears there.

Claude Code is the one you'll meet first. Its `dark-ansi` theme draws secondary text (tool output,
diff punctuation) that way, so in light mode it fades to near-white. Set its theme to
**Auto (match terminal)** with `/theme` (`"theme": "auto"` in `~/.claude/settings.json`): it
detects whether the terminal's background is light or dark and follows when it changes. Its own
colors replace Rhodonite's then. If you'd rather keep Rhodonite's, pick
**Light mode (ANSI colors only)** while you're in light mode and switch back to the dark one
after, or set Herdr's `minimum_contrast` (Settings, or `settings.json`) to about 2 so Herdr darkens
any text too faint to read, in every program, at the cost of flattening faint text to full black.

## Install

From [herdr.dev](https://herdr.dev), or from this repository:

```sh
git clone https://github.com/itriumid/felterra-deskmate-herdr
cd felterra-deskmate-herdr
./tools/install.sh          # links into ~/.config/herdr-app; --copy to copy instead
```

Then pick Deskmate in Settings › Look.

## Privacy

The same promise as Deskmate: Tompel knows _that_ something happened, never _what_ you typed. Herdr
doesn't hand keystrokes to mods, and this one doesn't ask. It reads agent states, space and tab
names, the folders and branches of their terminals (shown on tabs), and the settings above, and
sends nothing anywhere.

The top bar is the one place it runs programs, and for the meters only the ones you switch on:
macOS's own `iostat` and `sysctl` for the processor, `ioreg` for the graphics, `vm_stat` and
`sysctl` for memory, `route` and `netstat` for the network, `df` for storage and `pmset` for the
battery. What they report stays in the window, and none of them contacts a server. One thing runs
without a meter: while Animations is on, macOS's `defaults` every 10 seconds, to read whether Reduce
Motion is set. With Animations and the meters off, it runs nothing.

## Developing

```sh
npm install                 # @itrium/palettes, which the themes are built from
npm test                    # Tompel's decisions, the themes' contrast, themes up to date
npm run themes              # rewrites themes/ from @itrium/palettes
npm run font                # rebuilds the Itrium Pixel TTF from ../pixel-font
npm run art                 # redraws Tompel's frames from ../felterra-deskmate
npm run sounds              # makes his sounds again (needs ffmpeg with libmp3lame)
herdr-app check mods/deskmate
```

The font and the art are generated from sibling checkouts of
[pixel-font](https://github.com/itriumid/pixel-font) and
[felterra-deskmate](https://github.com/itriumid/felterra-deskmate), and the results are committed,
so installing needs neither. Both tools are reproducible: the same sources give the same bytes.
Walking, stretching and sleeping aren't among Deskmate's sprites, so their bodies are drawn here, in
`tools/tompel-bodies.mjs`, under the sprites' own head and colors.

## License

The code is GPL-3.0, like Deskmate (see [`LICENSE`](LICENSE)). Itrium Pixel is under the SIL Open
Font License 1.1 with the Reserved Font Name "Itrium" (see
[`mods/deskmate/fonts/LICENSE-ItriumPixel.txt`](mods/deskmate/fonts/LICENSE-ItriumPixel.txt)).
Tompel and Felterra are Itrium's.
