// Market Day, a patience game. Seven stalls hold five cards each, face up. Trade a stall's top
// card onto the basket when it's one higher or one lower than the basket's card (the market
// never closes: the Elder and the 1 are neighbors). Stuck? Draw from the cart. Clear every
// stall to win.
//
// Four suits from the village (fish, yarn, bells, paws), ranks 1 to 10, then Patch, Granny
// Whiskers and the Elder.

import { div } from "gpui-kit";
import { colors, button, accentLine, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";

const SUITS = [
  { name: "fish", color: (t) => t.ansi4 },
  { name: "yarn", color: (t) => t.ansi1 },
  { name: "bells", color: (t) => t.ansi3 },
  { name: "paws", color: (t) => t.ansi5 },
];
const FACES = { 11: ["P", "Patch"], 12: ["G", "Granny Whiskers"], 13: ["E", "the Elder"] };
const CARD_W = 72;
const CARD_H = 96;

const label = (r) => FACES[r]?.[0] ?? String(r);
const neighbors = (a, b) => Math.abs(a - b) === 1 || Math.abs(a - b) === 12;

export default class Market {
  init() {
    this.wins = 0;
    this.deal();
  }

  deal() {
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ s, r });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.stalls = Array.from({ length: 7 }, () => deck.splice(0, 5));
    this.basket = [deck.pop()];
    this.cart = deck;
    this.over = null;
  }

  get top() {
    return this.basket[this.basket.length - 1];
  }

  moves() {
    return this.stalls.some((s) => s.length && neighbors(s[s.length - 1].r, this.top.r));
  }

  check() {
    if (this.stalls.every((s) => !s.length)) {
      this.over = "won";
      this.wins++;
    } else if (!this.cart.length && !this.moves()) this.over = "lost";
  }

  card(c, id, o = {}) {
    const t = colors();
    const suit = SUITS[c.s];
    return div()
      .id(id)
      .w(CARD_W)
      .h(CARD_H)
      .bg(t.popover)
      .border(2)
      .border_color(o.playable ? accentLine() : t.border)
      .flex()
      .flex_col()
      .justify_between()
      .px(4)
      .py(o.covered ? 1 : 4)
      .text_color(suit.color(t))
      .when(Boolean(o.playable), (el) => el.cursor_pointer().hover((s) => s.bg(t.selected)))
      .when(Boolean(o.onClick), (el) =>
        el.on_click((_e, cx) => {
          o.onClick();
          cx.notify();
        }),
      )
      .when(Boolean(FACES[c.r]), (el) => el.tooltip(`${FACES[c.r][1]} of ${suit.name}`))
      .child(
        o.covered
          ? div().child(`${label(c.r)} ${suit.name}`)
          : div().text_size(BIG).line_height("34px").child(label(c.r)),
      )
      .child(div().flex().justify_end().child(suit.name));
  }

  render(_cx) {
    const t = colors();
    const stalls = this.stalls.map((s, i) =>
      div()
        .relative()
        .w(CARD_W)
        .h(CARD_H + 4 * 20)
        .children(
          s.map((c, k) => {
            const topCard = k === s.length - 1;
            const playable = topCard && !this.over && neighbors(c.r, this.top.r);
            return div()
              .absolute()
              .top(k * 20)
              .left(0)
              .child(
                this.card(c, `stall-${i}-${k}`, {
                  covered: !topCard,
                  playable,
                  onClick: playable
                    ? () => {
                        this.basket.push(s.pop());
                        this.check();
                      }
                    : null,
                }),
              );
          }),
        ),
    );
    const cart = div()
      .id("cart")
      .w(CARD_W)
      .h(CARD_H)
      .border(2)
      .border_color(t.border)
      .bg(this.cart.length ? t.accent : t.canvas)
      .text_color(t.accent_foreground)
      .flex()
      .items_center()
      .justify_center()
      .when(this.cart.length > 0 && !this.over, (el) =>
        el.cursor_pointer().on_click((_e, cx) => {
          this.basket.push(this.cart.pop());
          this.check();
          cx.notify();
        }),
      )
      .child(this.cart.length ? `${this.cart.length}` : "");
    const message =
      this.over === "won"
        ? "Sold out! The Elder is impressed."
        : this.over === "lost"
          ? "The cart is empty and nobody's trading."
          : "One higher or one lower.";
    const body = div()
      .size_full()
      .flex()
      .flex_col()
      .gap(12)
      .p(12)
      .bg(t.canvas)
      .child(div().flex().gap(10).children(stalls))
      .child(
        div()
          .flex()
          .items_center()
          .gap(12)
          .child(cart)
          .child(this.card(this.top, "basket"))
          .child(
            div()
              .flex()
              .flex_col()
              .gap(8)
              .child(
                div()
                  .text_color(
                    this.over === "won" ? t.done : this.over === "lost" ? t.blocked : t.muted,
                  )
                  .child(message),
              )
              .child(
                button("market-deal", "New day", () => this.deal(), {
                  primary: Boolean(this.over),
                }),
              ),
          ),
      );
    return gameFrame("market", this.wins ? `${this.wins} won` : "", body);
  }
}
