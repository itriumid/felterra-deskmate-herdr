// The dock: the desk's bottom edge. Spaces are tiles (name, their agents' state), then the shown
// space's tabs (name, branch, state), then a + for a new tab. Tompel lives on top of the tiles
// and walks to whatever needs you (tompel.js decides; this draws). His speech balloon sits beside
// him on the same ledge, so it never covers your work.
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
  DOT_W,
  accentLine,
  tompelImage,
  tompelSize,
  sound,
  note,
  quiet,
  setQuiet,
  panel,
} from "./kit.js";
import { tabLabel } from "./labels.js";
import { decide, changes, line, key, withSince, pick, ANTICS, PETS } from "./tompel.js";

const TILE_H = 30;

/**
 * The right-click menu on a space or tab tile: rename (Herdr asks for the name) or close (Tompel
 * asks first, as for a pane).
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
const BALLOON_W = 420;

export default class Dock {
  init(_p, cx) {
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
    const o = options();
    const now = Date.now();
    if (o.antics && !this.antic && this.state?.pose === "rest" && Math.random() < 0.22) {
      const name = pick(ANTICS, this.lastAntic);
      this.antic = name;
      this.lastAntic = name;
      cx.timer.after(ANTICS[name].ms, (cx) => {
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
    setShared("deskmate.dismissed", [...this.dismissed().filter((k) => live.has(k)), key(agent)]);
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
    const dot = (status) => (hasDot(status) ? DOT_W + 6 : 0);
    const spaceTile = (s, nameW) => {
      const name = fit(s.name, nameW);
      return {
        kind: "space",
        id: s.id,
        space: s,
        name,
        w: Math.ceil(8 + dot(s.status) + measure(name) + 8),
      };
    };
    // A tab's branch is the one its focused pane is on, else its first pane's that has one.
    const all = panes();
    const branchOf = (tab) => {
      const own = all.filter((p) => p.tab === tab.id && p.branch);
      return (own.find((p) => p.focused) ?? own[0])?.branch ?? null;
    };
    const tabTile = (t, nameW, branchW) => {
      const label = tabLabel(t, all, home());
      const name = fit(label, nameW);
      const b = branchW ? branchOf(t) : null;
      const branch = b && b !== label ? fit(b, branchW) : "";
      const w = 8 + dot(t.status) + measure(name) + (branch ? 8 + measure(branch) : 0) + 8;
      return { kind: "tab", id: t.id, tab: t, name, branch, w: Math.ceil(w) };
    };
    const tabs = list.find((s) => s.active)?.tabs ?? [];
    const tiles = [
      ...list.map((s) => spaceTile(s, spaceName)),
      ...tabs.map((t) => tabTile(t, tabName, narrow ? 0 : 165)),
    ];
    const room = width - PAD * 2 - 150; // leave room for the games and notes buttons
    const newTab = { kind: "new", id: "new-tab", name: "+", w: 30 };
    const span = (some) => some.reduce((sum, t) => sum + t.w + GAP, 0);
    let row = tiles;
    if (span(tiles) + newTab.w > room) {
      // Too many for one row. The tiles that must stay (the shown space and tab, and where
      // Tompel is headed) go first, their names shortened until they fit beside "more" and
      // the + tile; then the rest in order while there's room.
      const must = (t) =>
        t.kind === "space" ? t.space.active || t.space.id === want : t.tab.active;
      const moreW = Math.ceil(measure(`${tiles.length} more`) + 16);
      const budget = room - newTab.w - moreW - GAP;
      let kept = tiles.filter(must);
      for (let squeeze = 0.9; span(kept) > budget && squeeze > 0.15; squeeze -= 0.1) {
        kept = kept.map((t) =>
          t.kind === "space"
            ? spaceTile(t.space, spaceName * squeeze)
            : tabTile(t.tab, tabName * squeeze, 0),
        );
      }
      const byId = new Map(kept.map((t) => [t.id, t]));
      let used = span(kept);
      for (const t of tiles) {
        if (byId.has(t.id) || used + t.w + GAP > budget) continue;
        byId.set(t.id, t);
        used += t.w + GAP;
      }
      row = tiles.filter((t) => byId.has(t.id)).map((t) => byId.get(t.id));
      const hidden = tiles.filter((t) => !byId.has(t.id));
      if (hidden.length) {
        const name = `${hidden.length} more`;
        row.push({ kind: "more", id: "more", name, hidden, w: Math.ceil(measure(name) + 16) });
      }
    }
    row = [...row, newTab];
    let x = PAD;
    for (const t of row) {
      t.x = x;
      t.row = 0;
      x += t.w + GAP;
    }
    return { tiles: row, rows: 1 };
  }

  render(cx) {
    const t = colors();
    const o = options();
    const now = Date.now();
    const list = withSince(agents(), this.seen, now);
    const width = this.size.width || 1000;
    const height = this.size.height || 128;

    // What changed since the last look: notes, sounds, and the "for everything" balloons.
    for (const c of changes(this.before, list)) {
      note(c.text, c.kind);
      if (o.balloons === "always" && !quiet()) this.say(cx, c.text, 5000);
    }
    this.before = list;

    const state = decide({
      agents: list,
      spaces: spaces(),
      quiet: quiet(),
      options: o,
      now,
      dismissed: this.dismissed(),
    });
    this.state = state;
    const { tiles, rows } = this.layout(width, state.spot);
    const tilesTop = height - PAD / 2 - rows * (TILE_H + 4);
    const size = tompelSize();
    const blocked = list.filter((a) => a.status === "blocked").length;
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
        this.flash = { move: PETS[name], until: now + PETS[name].ms };
        cx.timer.after(PETS[name].ms + 20, (cx) => cx.notify());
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
    const f = timer();
    if (f?.done && f.done !== this.rang) {
      this.rang = f.done;
      if (!quiet()) sound("chirp");
      note(`${f.minutes} minutes of focus done.`, "done");
    }

    // Meow once when an agent has waited long enough.
    if (state.level >= 1 && state.agent && !this.meowed.has(key(state.agent))) {
      this.meowed.add(key(state.agent));
      sound("meow");
      note(line(state.agent, 1), "blocked");
    }

    // Where he's going: the middle of a tile, or the far corner.
    const tile = tiles.find((x) => x.kind === "space" && x.id === state.spot);
    const goal =
      state.spot === "corner" || !tile ? width - PAD - size / 2 : Math.round(tile.x + tile.w / 2);
    if (this.x === null) this.x = goal;
    if (goal !== this.x) {
      const duration = Math.max(250, Math.abs(goal - this.x) / WALK_SPEED);
      this.facingRight = goal > this.x;
      this.walkMs = duration;
      this.walkUntil = now + duration;
      this.x = goal;
      cx.timer.after(duration + 20, (cx) => cx.notify());
    }
    const walking = now < this.walkUntil;

    return (
      root(
        div()
          .id("dock")
          .relative()
          .size_full()
          .bg(t.canvas)
          .on_size_change((s, cx) => {
            this.size = s;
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
            .bg(t.border),
        )
        .children(tiles.map((x) => this.tile(x, tilesTop + x.row * (TILE_H + 4), state)))
        .child(this.notesButton(width, tilesTop))
        .child(this.balloon(cx, state, tilesTop, width, size))
        .child(this.tompel(state, walking, tilesTop, size))
    );
  }

  tile(x, top, state) {
    const t = colors();
    const base = div()
      .id(`tile-${x.id}`)
      .absolute()
      .left(x.x)
      .top(top)
      .w(x.w)
      .h(TILE_H)
      .flex()
      .items_center()
      .cursor_pointer();
    if (x.kind === "new") {
      return panel(div().size_full().flex().items_center().justify_center().child("+"), {
        shadow: 2,
        bg: t.raised,
      })
        .id("tile-new")
        .absolute()
        .left(x.x)
        .top(top)
        .w(x.w)
        .h(TILE_H)
        .cursor_pointer()
        .tooltip("New tab")
        .on_click(() => run("tab.new", {}));
    }
    if (x.kind === "more") {
      const items = x.hidden.map((h) =>
        h.kind === "space"
          ? { label: h.space.name, act: { run: ["space.select", { id: h.space.id }] } }
          : {
              label: tabLabel(h.tab, panes(), home()),
              act: { run: ["tab.select", { id: h.tab.id }] },
            },
      );
      return panel(div().size_full().flex().items_center().justify_center().child(x.name), {
        shadow: 2,
        bg: t.raised,
      })
        .id("tile-more")
        .absolute()
        .left(x.x)
        .top(top)
        .w(x.w)
        .h(TILE_H)
        .cursor_pointer()
        .tooltip("The spaces and tabs that don't fit")
        .on_click(() => tileMenu(items));
    }
    if (x.kind === "tab") {
      const on = x.tab.active;
      return base
        .px(8)
        .gap(6)
        .bg(on ? t.selected : "#00000000")
        .border_b(2)
        .border_color(on ? accentLine() : "#00000000")
        .text_color(on ? t.foreground : t.muted)
        .hover((s) => s.bg(t.hover))
        .tooltip("Double-click to rename, right-click to rename or close")
        .on_click((e) => run(e.click_count === 2 ? "tab.rename" : "tab.select", { id: x.tab.id }))
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          tileMenu([
            { label: "Rename tab…", act: { run: ["tab.rename", { id: x.tab.id }] } },
            { sep: true },
            { label: "Close tab", act: { close: ["tab", x.tab.id] } },
          ]);
        })
        .when(hasDot(x.tab.status), (el) => el.child(statusDot(x.tab.status)))
        .child(x.name)
        .when(Boolean(x.branch), (el) => el.child(div().text_color(t.muted).child(x.branch)));
    }
    const s = x.space;
    const wanted = state.agent?.space === s.id;
    const wobble = wanted && state.level === 2;
    const inner = div()
      .size_full()
      .flex()
      .items_center()
      .px(8)
      .gap(6)
      .when(hasDot(s.status), (el) => el.child(statusDot(s.status, { onAccent: s.active })))
      .child(
        div()
          .text_color(s.active ? t.accent_foreground : t.foreground)
          .child(x.name),
      );
    return panel(inner, {
      shadow: 2,
      bg: s.active ? t.accent : t.surface,
      edge: s.active ? t.accent : t.border,
    })
      .id(`tile-${x.id}`)
      .absolute()
      .left(x.x)
      .top(top)
      .w(x.w)
      .h(TILE_H)
      .cursor_pointer()
      .when(wobble, (el) => el.loop("left", { from: x.x - 1, to: x.x + 1, period: 260 }))
      .on_click((e) => run(e.click_count === 2 ? "space.rename" : "space.select", { id: s.id }))
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        tileMenu([
          { label: "Rename space…", act: { run: ["space.rename", { id: s.id }] } },
          { sep: true },
          { label: "Close space", act: { close: ["space", s.id] } },
        ]);
      });
  }

  notesButton(width, top) {
    return div()
      .absolute()
      .left(width - PAD - 140)
      .top(top)
      .flex()
      .gap(6)
      .child(
        button(
          "games",
          "Games",
          () =>
            openOverlay({
              mod: "deskmate",
              kind: "popup",
              at: "pointer",
              frame: "none",
              props: { role: "menu", items: gameItems() },
            }),
          {
            tooltip: "Something to do while agents work",
            w: 64,
            h: TILE_H,
          },
        ),
      )
      .child(this.notesOnly(top));
  }

  notesOnly(top) {
    return button(
      "notes",
      "Notes",
      () =>
        openOverlay({
          mod: "deskmate",
          props: { role: "notes" },
          kind: "window",
          key: "deskmate-notes",
          width: 460,
          height: 380,
        }),
      {
        tooltip: "What Tompel noticed",
        w: 64,
        h: TILE_H,
      },
    );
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
    const step = walking ? 220 : state.pace;
    // Two frames take turns: opacity runs far past 0..1 so each switch is almost instant, and
    // the second frame's loop is the first's turned around, so only one is ever showing. (With
    // the first frame always drawn, its tail showed beside the second frame's.)
    const pair = (a, b, period, low = -20, high = 21) => [
      tompelImage(a, size, this.facingRight)
        .absolute()
        .top(0)
        .left(0)
        .loop("opacity", { from: 1 - low, to: 1 - high, period, easing: "linear" }),
      tompelImage(b, size, this.facingRight)
        .absolute()
        .top(0)
        .left(0)
        .loop("opacity", { from: low, to: high, period, easing: "linear" }),
    ];
    let base;
    let over = null;
    if (move && move.frames.length > 1)
      [base, over] = pair(move.frames[0], move.frames[1], move.period);
    else if (move) base = tompelImage(move.frames[0], size, this.facingRight);
    else if (pose === "knit") [base, over] = pair("knit-left", "knit-right", step);
    else if (pose === "walk") [base, over] = pair("stomp-left", "stomp-right", step);
    else if (pose === "rest") [base, over] = pair("rest", "blink", 4200, -60, 1);
    else base = tompelImage(pose, size, this.facingRight);
    return div()
      .id("tompel")
      .absolute()
      .top(top)
      .left(Math.round(this.x - size / 2))
      .transition("left", { duration: Math.round(this.walkMs ?? 0), easing: "linear" })
      .w(size)
      .h(size)
      .cursor_pointer()
      .when(walking, (el) => el.loop("top", { from: top, to: top - 3, period: 220 }))
      .when(state.level === 2 && !walking, (el) =>
        el.loop("top", { from: top, to: top - 4, period: 500 }),
      )
      .tooltip("Tompel: click to pet him, right-click for his menu")
      .on_click((_e, cx) => {
        setShared("deskmate.pet", Date.now());
        cx.notify();
      })
      .on_mouse_down("right", (event, cx) => {
        cx.stop_propagation();
        this.menu(event, cx);
      })
      .child(base)
      .when(Boolean(over), (el) => el.child(over));
  }

  menu(_e, cx) {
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
      { sep: true },
      {
        label: "What did I miss?",
        act: {
          overlay: {
            mod: "deskmate",
            props: { role: "notes" },
            kind: "window",
            key: "deskmate-notes",
            width: 460,
            height: 380,
          },
        },
      },
      {
        label: quiet() ? "Wake Tompel up" : "Do not disturb",
        act: { shared: ["deskmate.quiet", !quiet()] },
      },
      { sep: true },
      { label: "Settings…", act: { run: ["app.settings", { section: "look" }] } },
    ];
  }

  /** A short balloon for an event, not about an agent waiting: it goes by itself. */
  say(cx, text, ms) {
    this.passing = { text, until: Date.now() + ms };
    cx.timer.after(ms + 20, (cx) => cx.notify());
  }

  balloon(cx, state, tilesTop, width, size) {
    const t = colors();
    const now = Date.now();
    let text = null;
    let actions = [];
    if (state.balloon && state.agent) {
      text = line(state.agent, state.level);
      const a = state.agent;
      actions = [
        [
          a.status === "blocked" ? "Take me there" : "Show me",
          () => {
            run("agent.focus", { terminal: a.address });
          },
          true,
        ],
        [a.status === "blocked" ? "Not now" : "Thanks", () => this.dismiss(a), false],
      ];
    } else if (timer()?.done && options().balloons !== "never") {
      const f = timer();
      text = `${f.minutes} minutes of focus. Tompel says stretch, drink some water, look out a window.`;
      actions = [
        ["Taking a break", () => stopTimer(), true],
        ["5 more minutes", () => startTimer(5), false],
      ];
    } else if (this.passing && now < this.passing.until) {
      text = this.passing.text;
    }
    if (!text || quiet()) return div();
    const w = Math.min(BALLOON_W, width - size - PAD * 4);
    const onRight = this.x < width / 2;
    const left = onRight ? this.x + size / 2 + 6 : this.x - size / 2 - 6 - w;
    const top = Math.max(4, tilesTop - 4 - 80);
    const body = div()
      .flex()
      .flex_col()
      .gap(6)
      .p(8)
      .child(div().child(text))
      .when(actions.length > 0, (el) =>
        el.child(
          div()
            .flex()
            .gap(6)
            .children(
              actions.map(([label, fn, primary], i) =>
                button(`balloon-${i}`, label, fn, { primary }),
              ),
            ),
        ),
      );
    return panel(body, { id: "balloon", bg: t.popover, shadow: 3, fill: false })
      .absolute()
      .left(Math.round(left))
      .top(top)
      .w(w)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation());
  }
}
