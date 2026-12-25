// Firefly Catch: thirty seconds, fireflies drift up out of the grass, click to catch them. If an
// agent finishes or needs you while you play, the fireflies fly home and the game says so: it
// never keeps you from your work.

import { div } from "gpui-kit";
import { agents, checking } from "herdr";
import { colors, button, best, keepBest, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";

const LENGTH = 30_000;
const LIFE = 2200;

const stateOf = (agent) => `${agent.address}:${agent.status}:${agent.since ?? agent.seq}`;

export default class Fireflies {
  init() {
    this.state = "ready"; // ready | playing | over
    this.flies = [];
    this.caught = 0;
    this.size = { width: 400, height: 280 };
  }

  start(cx) {
    this.state = "playing";
    this.flies = [];
    this.caught = 0;
    this.ends = Date.now() + LENGTH;
    this.why = null;
    // The states already waiting when the round starts, by agent and when they began: the same
    // agent finishing again later still ends the round.
    this.calm = new Set(
      agents()
        .filter((agent) => agent.status === "blocked" || agent.status === "done")
        .map(stateOf),
    );
    if (checking()) return;
    this.task = cx.timer.every(450, (cx) => this.tick(cx));
  }

  stop(why) {
    this.state = "over";
    this.why = why;
    // The fireflies fly home with the round: left on the field, they'd stay clickable under the
    // results and count past the best score already kept.
    this.flies = [];
    keepBest("fireflies", this.caught);
    this.task?.cancel?.();
  }

  tick(cx) {
    if (this.state !== "playing") return;
    const now = Date.now();
    const news = agents().find(
      (agent) =>
        (agent.status === "blocked" || agent.status === "done") && !this.calm.has(stateOf(agent)),
    );
    if (news)
      this.stop(
        `${news.program?.name ?? "Your agent"} ${news.status === "blocked" ? "needs you" : "finished"}. The fireflies flew home.`,
      );
    else if (now >= this.ends) this.stop("Time's up.");
    else {
      this.flies = this.flies.filter((fly) => now - fly.born < LIFE && !fly.caught);
      const { width, height } = this.size;
      for (let count = 0; count < 1 + Math.floor(Math.random() * 2); count++) {
        this.flies.push({
          id: Math.random().toString(36).slice(2),
          x: 16 + Math.random() * (width - 40),
          y: 40 + Math.random() * (height - 90),
          born: now,
          drift: 6 + Math.random() * 10,
        });
      }
    }
    cx.notify();
  }

  render(cx) {
    const palette = colors();
    const left =
      this.state === "playing" ? Math.max(0, Math.ceil((this.ends - Date.now()) / 1000)) : 0;
    const field = div()
      .id("field")
      .size_full()
      .relative()
      .bg(palette.canvas)
      .overflow_hidden()
      .on_size_change((size, cx) => {
        this.size = size;
        cx.notify();
      })
      // Grass along the bottom.
      .child(div().absolute().left(0).bottom(0).w_full().h(18).bg(palette.ansi2).opacity(0.35))
      .children(
        this.flies.map((fly) =>
          div()
            .id(`fly-${fly.id}`)
            .absolute()
            .left(fly.x)
            .top(fly.y)
            .w(14)
            .h(14)
            .flex()
            .items_center()
            .justify_center()
            .cursor_pointer()
            .loop("top", { from: fly.y, to: fly.y - fly.drift, period: 1400 })
            .on_mouse_down("left", (_event, cx) => {
              if (fly.caught || this.state !== "playing") return;
              fly.caught = true;
              this.flies = this.flies.filter((other) => other !== fly);
              this.caught++;
              cx.notify();
            })
            .child(
              div()
                .w(6)
                .h(6)
                .bg(palette.ansi11)
                .loop("opacity", { from: 0.45, to: 1, period: 700 }),
            ),
        ),
      )
      .when(this.state !== "playing", (element) =>
        element.child(
          div()
            .absolute()
            .size_full()
            .flex()
            .flex_col()
            .items_center()
            .justify_center()
            .gap(10)
            .child(
              div()
                .text_size(BIG)
                .line_height("36px")
                .child(this.state === "over" ? `${this.caught} caught` : "Firefly Catch"),
            )
            .child(
              div()
                .text_color(palette.muted)
                .child(this.why ?? "Click the fireflies before they fade."),
            )
            .when(best("fireflies") > 0, (element) =>
              element.child(
                div()
                  .text_color(palette.muted)
                  .child(`Best: ${best("fireflies")}`),
              ),
            )
            .child(
              button(
                "ff-go",
                this.state === "over" ? "Again" : "Start",
                (_event, cx) => this.start(cx),
                { primary: true },
              ),
            ),
        ),
      );
    return gameFrame(
      "fireflies",
      this.state === "playing" ? `${this.caught} caught · ${left}s` : "",
      field,
    );
  }
}
