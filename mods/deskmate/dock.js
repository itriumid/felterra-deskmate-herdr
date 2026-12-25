// The dock: the desk's bottom edge. Spaces are tiles (name, their agents' state), then a + for a
// new space, the shown space's tabs (name, branch, state), and a + for a new tab. Tompel lives on
// top of the tiles and walks to whatever needs you (tompel.js decides; this draws). His speech
// balloon sits beside him on the same ledge, so it never covers your work or the tiles.
//
// Tiles are laid out here to the pixel (kit.measure), not by flexbox, so the dock knows where
// every tile's middle is and Tompel can walk to it. They keep to one row, the one Tompel sits
// on: what doesn't fit goes behind a "more" tile, and on a narrow (portrait) screen the names
// shorten first. The shown space and tab always keep their tiles.

import { div } from "gpui-kit";
import {
  agents,
  spaces,
  panes,
  run,
  shared,
  setShared,
  setBadge,
  openOverlay,
  checking,
  home,
} from "herdr";
import {
  timer,
  startTimer,
  stopTimer,
  gameItems,
  colors,
  options,
  measure,
  fit,
  root,
  button,
  statusDot,
  hasDot,
  DOT_WIDTH,
  accentLine,
  tompelImage,
  tompelSize,
  sound,
  note,
  quiet,
  moving,
  panel,
  sprite,
  withStatus,
  NOTES_WINDOW,
} from "./kit.js";
import { tabLabel } from "./labels.js";
import {
  balloonShape,
  tileWidth,
  BUTTON_GAP,
  TILE_GAP,
  TILE_HEIGHT,
  TILE_PADDING,
} from "./layout.js";
import {
  decide,
  changes,
  line,
  key,
  withSince,
  pick,
  artWidth,
  doing,
  ANTICS,
  ART,
  BREATH,
  PETS,
  SLEEP,
  STEP,
  WALK,
} from "./tompel.js";

/**
 * The right-click menu on a space or tab tile: a new one, rename (Herdr asks for the name) or close
 * (Tompel asks first, as for a pane).
 */
const tileMenu = (items) =>
  openOverlay({
    mod: "deskmate",
    kind: "popup",
    at: "pointer",
    frame: "none",
    props: { role: "menu", items },
  });
const GAP = 6;
const PAD = 10;
const WALK_SPEED = 0.32; // px per ms
const END_WIDTH = Math.max(tileWidth("Games"), tileWidth("Notes")); // the tiles at the right end
const BALLOON_NAME = 130; // px a space's or tab's name gets in the balloon
/**
 * The balloon's tail, 2 px cells pointing left at him: "#" is its outline, "o" its face. The last
 * column lies over the panel's own outline and opens it.
 */
const TAIL = ["...##", "..#oo", ".#ooo", "#oooo", ".#ooo", "..#oo", "...##"];
const TAIL_CELL = 2;
const TAIL_WIDTH = 4 * TAIL_CELL; // what shows outside the panel

export default class Dock {
  init(_properties, cx) {
    this.size = { width: 0, height: 0 };
    this.x = null; // Tompel's middle, px
    this.facingRight = false;
    this.walkUntil = 0;
    this.antic = null;
    this.seen = new Map();
    this.before = withSince(agents(), this.seen, Date.now());
    this.meowed = new Set();
    this.flash = null; // a pose he strikes briefly after doing something for you
    if (checking()) return;
    // Antics and escalation are about time passing, which nothing else redraws for.
    cx.timer.every(5000, (cx) => this.tick(cx));
  }

  tick(cx) {
    const preferences = options();
    const now = Date.now();
    if (
      preferences.antics &&
      moving() &&
      !this.antic &&
      this.state?.pose === "rest" &&
      Math.random() < 0.22
    ) {
      const name = pick(ANTICS, this.lastAntic);
      this.antic = name;
      this.lastAntic = name;
      cx.timer.after(ANTICS[name].duration, (cx) => {
        this.antic = null;
        cx.notify();
      });
    }
    // Escalation steps are a matter of time, so look again.
    if (this.state?.agent && now - (this.state.agent.since ?? now) >= 60_000) cx.notify();
    else if (this.antic) cx.notify();
  }

  dismissed() {
    return shared("deskmate.dismissed") ?? [];
  }

  dismiss(agent) {
    const live = new Set(withSince(agents(), this.seen, Date.now()).map(key));
    setShared("deskmate.dismissed", [
      ...this.dismissed().filter((entry) => live.has(entry)),
      key(agent),
    ]);
  }

  /**
   * Lays the tiles out in one row; returns them with x and w. `want` is a space that has to keep
   * its tile (where Tompel is going), besides the shown space and tab.
   */
  layout(width, want) {
    const list = spaces();
    const narrow = width < 900;
    const spaceName = narrow ? 180 : 270;
    const tabName = narrow ? 120 : 210;
    const mark = (status) => (hasDot(status) ? DOT_WIDTH : 0);
    const spaceTile = (space, nameWidth) => {
      const name = fit(space.name, nameWidth);
      return {
        kind: "space",
        id: space.id,
        space: space,
        name,
        width: tileWidth(name, mark(space.status)),
      };
    };
    // A tab's branch is the one its focused pane is on, else its first pane's that has one.
    const all = panes();
    const branchOf = (tab) => {
      const own = all.filter((pane) => pane.tab === tab.id && pane.branch);
      return (own.find((pane) => pane.focused) ?? own[0])?.branch ?? null;
    };
    const tabTile = (tab, nameWidth, branchWidth) => {
      const label = tabLabel(tab, all, home());
      const name = fit(label, nameWidth);
      const paneBranch = branchWidth ? branchOf(tab) : null;
      const branch = paneBranch && paneBranch !== label ? fit(paneBranch, branchWidth) : "";
      // Flat, so it has no outline at its sides, only its padding.
      const width =
        2 * TILE_PADDING +
        (mark(tab.status) ? mark(tab.status) + TILE_GAP : 0) +
        measure(name) +
        (branch ? TILE_GAP + measure(branch) : 0);
      return { kind: "tab", id: tab.id, tab, name, branch, width: Math.ceil(width) };
    };
    const tabs = list.find((space) => space.active)?.tabs ?? [];
    const tiles = [
      ...list.map((space) => spaceTile(space, spaceName)),
      ...tabs.map((tab) => tabTile(tab, tabName, narrow ? 0 : 165)),
    ];
    const room = width - PAD * 2 - 2 * (GAP + END_WIDTH); // leave room for Games and Notes
    // One + after the spaces and one after the tabs. Side by side in one row they'd look the
    // same, so each says what it makes, unless the screen is narrow.
    const newTile = (id, what, command) => {
      const name = narrow ? "+" : `+ ${what}`;
      const width = Math.max(TILE_HEIGHT, tileWidth(name));
      return { kind: "new", id, name, command, tip: `New ${what.toLowerCase()}`, width };
    };
    const newSpace = newTile("new-space", "Space", "space.new");
    const newTab = newTile("new-tab", "Tab", "tab.new");
    const newWidth = newSpace.width + GAP + newTab.width;
    const span = (some) => some.reduce((sum, tile) => sum + tile.width + GAP, 0);
    let row = tiles;
    if (span(tiles) + newWidth > room) {
      // Too many for one row. The tiles that must stay (the shown space and tab, and where
      // Tompel is headed) go first, their names shortened until they fit beside "more" and
      // the + tiles; then the rest in order while there's room.
      const must = (tile) =>
        tile.kind === "space" ? tile.space.active || tile.space.id === want : tile.tab.active;
      const moreWidth = tileWidth(`${tiles.length} more`);
      const budget = room - newWidth - moreWidth - GAP;
      let kept = tiles.filter(must);
      for (let squeeze = 0.9; span(kept) > budget && squeeze > 0.15; squeeze -= 0.1) {
        kept = kept.map((tile) =>
          tile.kind === "space"
            ? spaceTile(tile.space, spaceName * squeeze)
            : tabTile(tile.tab, tabName * squeeze, 0),
        );
      }
      const byId = new Map(kept.map((tile) => [tile.id, tile]));
      let used = span(kept);
      for (const tile of tiles) {
        if (byId.has(tile.id) || used + tile.width + GAP > budget) continue;
        byId.set(tile.id, tile);
        used += tile.width + GAP;
      }
      row = tiles.filter((tile) => byId.has(tile.id)).map((tile) => byId.get(tile.id));
      const hidden = tiles.filter((tile) => !byId.has(tile.id));
      if (hidden.length) {
        const name = `${hidden.length} more`;
        row.push({ kind: "more", id: "more", name, hidden, width: tileWidth(name) });
      }
    }
    const isSpace = (tile) => tile.kind === "space";
    row = [...row.filter(isSpace), newSpace, ...row.filter((tile) => !isSpace(tile)), newTab];
    let x = PAD;
    for (const tile of row) {
      tile.x = x;
      tile.row = 0;
      x += tile.width + GAP;
    }
    return { tiles: row, rows: 1 };
  }

  render(cx) {
    const palette = colors();
    const preferences = options();
    const now = Date.now();
    const list = withSince(agents(), this.seen, now);
    const width = this.size.width || 1000;
    const height = this.size.height || 128;

    // What changed since the last look: notes, sounds, and the "for everything" balloons.
    for (const change of changes(this.before, list)) {
      note(change.text, change.kind, change.agent);
      if (preferences.balloons === "always" && !quiet()) this.say(cx, change.text, 5000);
    }
    this.before = list;

    const state = decide({
      agents: list,
      spaces: spaces(),
      quiet: quiet(),
      options: preferences,
      now,
      dismissed: this.dismissed(),
    });
    this.state = state;
    const { tiles, rows } = this.layout(width, state.spot);
    const tilesTop = height - PAD / 2 - rows * (TILE_HEIGHT + 4);
    const size = tompelSize();
    const blocked = list.filter((agent) => agent.status === "blocked").length;
    if (blocked !== this.badge) {
      this.badge = blocked;
      setBadge(blocked ? String(blocked) : null);
    }

    // Petting him (a click on him): one of his happy moves, a different one from last time.
    const pet = shared("deskmate.pet");
    if (pet && pet !== this.petted) {
      if (this.petted !== undefined) {
        const name = pick(PETS, this.lastPet);
        this.lastPet = name;
        this.flash = { move: PETS[name], until: now + PETS[name].duration };
        cx.timer.after(PETS[name].duration + 20, (cx) => cx.notify());
        if (!quiet()) sound("purr");
      }
      this.petted = pet;
    } else if (this.petted === undefined) this.petted = pet ?? null;

    // He did something for you (closed a window, say): a quick swat to show it was him.
    const did = shared("deskmate.did");
    if (did && did.at !== this.didAt) {
      if (this.didAt !== undefined && now - did.at < 3000) {
        this.flash = { pose: did.pose ?? "swat", until: now + 900 };
        cx.timer.after(920, (cx) => cx.notify());
      }
      this.didAt = did.at;
    } else if (this.didAt === undefined) this.didAt = did?.at ?? null;

    // The focus timer rang: one chirp and a note.
    const focus = timer();
    if (focus?.done && focus.done !== this.rang) {
      this.rang = focus.done;
      if (!quiet()) sound("chirp");
      note(`${focus.minutes} minutes of focus done.`, "done");
    }

    // Meow once when an agent has waited long enough.
    if (state.level >= 1 && state.agent && !this.meowed.has(key(state.agent))) {
      this.meowed.add(key(state.agent));
      sound("meow");
      note(line(state.agent, 1), "blocked", state.agent);
    }

    // Where he's going: the middle of a tile, or the far corner.
    const tile = tiles.find(
      (candidate) => candidate.kind === "space" && candidate.id === state.spot,
    );
    const goal =
      state.spot === "corner" || !tile
        ? width - PAD - (size * artWidth(SLEEP[0])) / ART / 2
        : Math.round(tile.x + tile.width / 2);
    if (this.x === null) this.x = goal;
    if (!moving()) {
      // Everything holds still: he's simply there, even if he was on his way.
      this.steps?.cancel?.();
      if (goal !== this.x) this.facingRight = goal > this.x;
      this.walkDuration = 0;
      this.walkUntil = 0;
      this.x = goal;
    } else if (goal !== this.x) {
      const duration = Math.max(250, Math.abs(goal - this.x) / WALK_SPEED);
      this.facingRight = goal > this.x;
      this.walkDuration = duration;
      this.walkFrom = now;
      this.walkUntil = now + duration;
      this.x = goal;
      // Each step is a drawing of its own, so the dock redraws at every step until he's there.
      this.steps?.cancel?.();
      this.steps = cx.timer.every(STEP, (cx) => {
        if (Date.now() >= this.walkUntil) this.steps?.cancel?.();
        cx.notify();
      });
    }
    const walking = now < this.walkUntil;

    return (
      root(
        div()
          .id("dock")
          .relative()
          .size_full()
          .bg(palette.canvas)
          .on_size_change((size, cx) => {
            this.size = size;
            cx.notify();
          }),
      )
        // The ledge: the tiles' shelf.
        .child(
          div()
            .absolute()
            .left(0)
            .top(tilesTop - 4)
            .w_full()
            .h(2)
            .bg(palette.border),
        )
        .children(
          tiles.map((tile) => this.tile(tile, tilesTop + tile.row * (TILE_HEIGHT + 4), state)),
        )
        .children(this.endTiles(width, tilesTop))
        .children(this.balloon(state, tilesTop, width, size))
        .child(this.tompel(state, walking, tilesTop, size))
    );
  }

  tile(tile, top, state) {
    const palette = colors();
    if (tile.kind === "new")
      return this.plainTile(tile, top, tile.tip, () => run(tile.command, {}));
    if (tile.kind === "more") {
      const items = tile.hidden.map((entry) =>
        entry.kind === "space"
          ? { label: entry.space.name, act: { run: ["space.select", { id: entry.space.id }] } }
          : {
              label: tabLabel(entry.tab, panes(), home()),
              act: { run: ["tab.select", { id: entry.tab.id }] },
            },
      );
      return this.plainTile(tile, top, "The spaces and tabs that don't fit", () => tileMenu(items));
    }
    if (tile.kind === "tab") {
      const on = tile.tab.active;
      return div()
        .id(`tile-${tile.id}`)
        .role("button")
        .accessibility_label(`Tab ${withStatus(tile.name, tile.tab.status)}${on ? ", shown" : ""}`)
        .absolute()
        .left(tile.x)
        .top(top)
        .w(tile.width)
        .h(TILE_HEIGHT)
        .flex()
        .items_center()
        .cursor_pointer()
        .px(TILE_PADDING)
        .gap(TILE_GAP)
        .whitespace_nowrap()
        .bg(on ? palette.selected : "#00000000")
        .border_b(2)
        .border_color(on ? accentLine() : "#00000000")
        .text_color(on ? palette.foreground : palette.muted)
        .hover((style) => style.bg(palette.hover))
        .tooltip("Double-click to rename, right-click to rename or close")
        .on_click((event) =>
          run(event.click_count === 2 ? "tab.rename" : "tab.select", { id: tile.tab.id }),
        )
        .on_mouse_down("right", (_event, cx) => {
          cx.stop_propagation();
          tileMenu([
            { label: "New tab", act: { run: ["tab.new", {}] } },
            { separator: true },
            { label: "Rename tab…", act: { run: ["tab.rename", { id: tile.tab.id }] } },
            { separator: true },
            { label: "Close tab", act: { close: ["tab", tile.tab.id] } },
          ]);
        })
        .when(hasDot(tile.tab.status), (element) => element.child(statusDot(tile.tab.status)))
        .child(tile.name)
        .when(Boolean(tile.branch), (element) =>
          element.child(div().text_color(palette.muted).child(tile.branch)),
        );
    }
    const space = tile.space;
    const wanted = state.agent?.space === space.id;
    const wobble = wanted && state.level === 2 && moving();
    const inner = div()
      .size_full()
      .flex()
      .items_center()
      .px(TILE_PADDING)
      .gap(TILE_GAP)
      .whitespace_nowrap()
      .when(hasDot(space.status), (element) =>
        element.child(statusDot(space.status, { onAccent: space.active })),
      )
      .child(
        div()
          .text_color(space.active ? palette.accent_foreground : palette.foreground)
          .child(tile.name),
      );
    return panel(inner, {
      shadow: 2,
      background: space.active ? palette.accent : palette.surface,
      edge: space.active ? accentLine() : palette.border,
      hover: space.active ? palette.accent : palette.raised,
    })
      .id(`tile-${tile.id}`)
      .role("button")
      .accessibility_label(
        `Space ${withStatus(space.name, space.status)}${space.active ? ", shown" : ""}`,
      )
      .absolute()
      .left(tile.x)
      .top(top)
      .w(tile.width)
      .h(TILE_HEIGHT)
      .cursor_pointer()
      .when(wobble, (element) =>
        element.loop("left", { from: tile.x - 1, to: tile.x + 1, period: 260 }),
      )
      .on_click((event) =>
        run(event.click_count === 2 ? "space.rename" : "space.select", { id: space.id }),
      )
      .on_mouse_down("right", (_event, cx) => {
        cx.stop_propagation();
        tileMenu([
          { label: "New space", act: { run: ["space.new", {}] } },
          { separator: true },
          { label: "Rename space…", act: { run: ["space.rename", { id: space.id }] } },
          { separator: true },
          { label: "Close space", act: { close: ["space", space.id] } },
        ]);
      });
  }

  /** A tile that isn't a space or a tab: it says what it does, and does it. */
  plainTile({ id, name, x, width }, top, tip, act) {
    const palette = colors();
    return panel(div().size_full().flex().items_center().justify_center().child(name), {
      shadow: 2,
      background: palette.raised,
      hover: palette.border,
    })
      .id(`tile-${id}`)
      .role("button")
      .accessibility_label(name === "+" ? tip : name)
      .absolute()
      .left(x)
      .top(top)
      .w(width)
      .h(TILE_HEIGHT)
      .cursor_pointer()
      .tooltip(tip)
      .on_click(act);
  }

  /** Games and Notes, at the right end of the row. */
  endTiles(width, top) {
    const at = (place) => width - PAD - place * END_WIDTH - (place - 1) * GAP;
    const tile = (id, name, place) => ({ id, name, x: at(place), width: END_WIDTH });
    return [
      this.plainTile(tile("games", "Games", 2), top, "Something to do while agents work", () =>
        tileMenu(gameItems(true)),
      ),
      this.plainTile(tile("notes", "Notes", 1), top, "What Tompel noticed", () =>
        openOverlay(NOTES_WINDOW),
      ),
    ];
  }

  tompel(state, walking, tilesTop, size) {
    const breakTime = Boolean(timer()?.done) && !state.agent && !quiet();
    const flashing = this.flash && Date.now() < this.flash.until;
    // A move (a pet, an antic) is one frame or two in turn; anything else is a pose by name.
    const move = flashing
      ? (this.flash.move ?? { frames: [this.flash.pose] })
      : !walking && !breakTime && this.antic && state.pose === "rest"
        ? ANTICS[this.antic]
        : null;
    const pose = move ? "move" : walking ? "walk" : breakTime ? "yawn" : state.pose;
    const top = tilesTop - 4 - size + 2; // sitting on the ledge
    // Two frames take turns: opacity runs far past 0..1 so each switch is almost instant, and
    // the second frame's loop is the first's turned around, so only one is ever showing. (With
    // the first frame always drawn, its tail showed beside the second frame's.) Holding still, he
    // keeps the first.
    const pair = (first, second, period, low = -20, high = 21) => {
      if (!moving()) return [tompelImage(first, size, this.facingRight), null];
      return [
        tompelImage(first, size, this.facingRight)
          .absolute()
          .top(0)
          .left(0)
          .loop("opacity", { from: 1 - low, to: 1 - high, period, easing: "linear" }),
        tompelImage(second, size, this.facingRight)
          .absolute()
          .top(0)
          .left(0)
          .loop("opacity", { from: low, to: high, period, easing: "linear" }),
      ];
    };
    let base;
    let over = null;
    if (move && move.frames.length > 1)
      [base, over] = pair(move.frames[0], move.frames[1], move.period);
    else if (move) base = tompelImage(move.frames[0], size, this.facingRight);
    else if (pose === "knit") [base, over] = pair("knit-left", "knit-right", state.pace);
    else if (pose === "sleep") [base, over] = pair(...SLEEP, BREATH);
    else if (pose === "walk") {
      const step = Math.floor((Date.now() - this.walkFrom) / STEP) % WALK.length;
      base = tompelImage(WALK[step], size, this.facingRight);
    } else if (pose === "rest") [base, over] = pair("rest", "blink", 4200, -60, 1);
    else base = tompelImage(pose, size, this.facingRight);
    return (
      div()
        .id("tompel")
        .role("button")
        .accessibility_label(breakTime ? "Tompel says it's time for a break" : doing(state))
        .absolute()
        .top(top)
        .left(Math.round(this.x - size / 2))
        // Without the transition, one that's under way stops too.
        .when(moving(), (element) =>
          element.transition("left", {
            duration: Math.round(this.walkDuration ?? 0),
            easing: "linear",
          }),
        )
        .w(size)
        .h(size)
        .cursor_pointer()
        .when(state.level === 2 && !walking && moving(), (element) =>
          element.loop("top", { from: top, to: top - 4, period: 500 }),
        )
        .tooltip("Tompel: click to pet him, right-click for his menu")
        .on_click((_event, cx) => {
          setShared("deskmate.pet", Date.now());
          cx.notify();
        })
        .on_mouse_down("right", (event, cx) => {
          cx.stop_propagation();
          this.menu(event, cx);
        })
        .child(base)
        .when(Boolean(over), (element) => element.child(over))
    );
  }

  menu(_event, cx) {
    openOverlay({
      mod: "deskmate",
      props: { role: "menu", items: this.menuItems() },
      kind: "popup",
      at: "pointer",
      frame: "none",
    });
    cx.notify();
  }

  /** The focus timer's items: start one, or stop the one running or ringing. */
  focusItems() {
    const focus = timer();
    if (focus?.ends) {
      const left = Math.max(1, Math.ceil((focus.ends - Date.now()) / 60_000));
      return [
        {
          label: `Stop the focus timer (${left} minute${left === 1 ? "" : "s"} left)`,
          act: { shared: ["deskmate.timer", null] },
        },
      ];
    }
    if (focus?.done)
      return [{ label: "Back from my break", act: { shared: ["deskmate.timer", null] } }];
    return [15, 25, 50].map((minutes) => ({
      label: `Focus for ${minutes} minutes`,
      act: { timer: minutes },
    }));
  }

  menuItems() {
    return [
      ...this.focusItems(),
      { separator: true },
      {
        label: "What did I miss?",
        act: { overlay: NOTES_WINDOW },
      },
      {
        label: quiet() ? "Wake Tompel up" : "Do not disturb",
        act: { shared: ["deskmate.quiet", !quiet()] },
      },
      { separator: true },
      { label: "Settings…", act: { run: ["app.settings", { section: "look" }] } },
    ];
  }

  /** A short balloon for an event, not about an agent waiting: it goes by itself. */
  say(cx, text, duration) {
    this.passing = { text, until: Date.now() + duration };
    cx.timer.after(duration + 20, (cx) => cx.notify());
  }

  /** His balloon, if he has something to say: its panel, and the tail that points at him. */
  balloon(state, tilesTop, width, size) {
    const palette = colors();
    const now = Date.now();
    let text = null;
    let actions = [];
    if (state.balloon && state.agent) {
      text = line(state.agent, state.level, (name) => fit(name, BALLOON_NAME));
      const agent = state.agent;
      actions = [
        [
          agent.status === "blocked" ? "Take me there" : "Show me",
          () => {
            run("agent.focus", { terminal: agent.address });
          },
          true,
        ],
        [agent.status === "blocked" ? "Not now" : "Thanks", () => this.dismiss(agent), false],
      ];
    } else if (timer()?.done && options().balloons !== "never") {
      const focus = timer();
      text = `${focus.minutes} minutes of focus. Tompel says stretch, drink some water, look out a window.`;
      actions = [
        ["Taking a break", () => stopTimer(), true],
        ["5 more minutes", () => startTimer(5), false],
      ];
    } else if (this.passing && now < this.passing.until) {
      text = this.passing.text;
    }
    if (!text || quiet()) return [];
    // Beside him, on whichever side has more room, and on the ledge: never over the tiles.
    const onRight = this.x < width / 2;
    const near = this.x + (onRight ? 1 : -1) * (size / 2 + TAIL_WIDTH);
    const shape = balloonShape({
      text,
      labels: actions.map(([label]) => label),
      room: Math.round(onRight ? width - PAD - near : near - PAD),
    });
    const left = Math.round(onRight ? near : near - shape.width);
    const top = tilesTop - 4 - 3 - shape.height;
    const buttons = div()
      .flex()
      .flex_none()
      .gap(BUTTON_GAP)
      .children(
        actions.map(([label, action, primary], index) =>
          button(`balloon-${index}`, label, action, { primary }),
        ),
      );
    const words = div()
      .flex_1()
      .whitespace_nowrap()
      .children(shape.lines.map((entry) => div().child(entry)));
    const body = div()
      .size_full()
      .px(8)
      .py(6)
      .flex()
      .when(shape.stacked, (element) => element.flex_col().gap(4))
      .when(!shape.stacked, (element) => element.items_center().gap(12))
      .child(words)
      .when(actions.length > 0, (element) => element.child(buttons));
    const balloon = panel(body, { background: palette.popover, shadow: 3 })
      .id("balloon")
      .role("alert")
      .accessibility_label(text)
      .absolute()
      .left(left)
      .top(top)
      .w(shape.width)
      .h(shape.height)
      .on_mouse_down("left", (_event, cx) => cx.stop_propagation())
      .when(shape.lines.at(-1).endsWith("…"), (element) => element.tooltip(text));
    const face = { "#": palette.border, o: palette.popover };
    const tail = div()
      .absolute()
      .left(onRight ? left - TAIL_WIDTH : left + shape.width - TAIL_CELL)
      .top(top + Math.round(shape.height / 2) - TAIL.length)
      .w(TAIL[0].length * TAIL_CELL)
      .h(TAIL.length * TAIL_CELL)
      .children(sprite(TAIL, face, TAIL_CELL, !onRight));
    return [balloon, tail];
  }
}
