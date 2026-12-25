// Market Day, a patience game. Seven stalls hold five cards each, face up. Trade a stall's top
// card onto the basket when it's one higher or one lower than the basket's card (the market
// never closes: the Elder and the 1 are neighbors). Stuck? Draw from the cart. Clear every
// stall to win.
//
// Four suits from the village (fish, yarn, bells, paws), ranks 1 to 10, then Patch, Granny
// Whiskers and the Elder.

import { div } from "gpui-kit";
import { colors, button, accentLine, best, keepBest, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";

const SUITS = [
  { name: "fish", color: (palette) => palette.ansi4 },
  { name: "yarn", color: (palette) => palette.ansi1 },
  { name: "bells", color: (palette) => palette.ansi3 },
  { name: "paws", color: (palette) => palette.ansi5 },
];
const FACES = { 11: ["P", "Patch"], 12: ["G", "Granny Whiskers"], 13: ["E", "the Elder"] };
const CARD_WIDTH = 72;
const CARD_HEIGHT = 96;

const label = (rank) => FACES[rank]?.[0] ?? String(rank);
const neighbors = (first, second) =>
  Math.abs(first - second) === 1 || Math.abs(first - second) === 12;

export default class Market {
  init() {
    this.deal();
  }

  deal() {
    const deck = [];
    for (let suit = 0; suit < 4; suit++)
      for (let rank = 1; rank <= 13; rank++) deck.push({ suit, rank });
    for (let index = deck.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [deck[index], deck[other]] = [deck[other], deck[index]];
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
    return this.stalls.some(
      (stall) => stall.length && neighbors(stall[stall.length - 1].rank, this.top.rank),
    );
  }

  check() {
    if (this.stalls.every((stall) => !stall.length)) {
      this.over = "won";
      keepBest("market", best("market") + 1);
    } else if (!this.cart.length && !this.moves()) this.over = "lost";
  }

  card(card, id, choices = {}) {
    const palette = colors();
    const suit = SUITS[card.suit];
    return div()
      .id(id)
      .w(CARD_WIDTH)
      .h(CARD_HEIGHT)
      .bg(palette.popover)
      .border(2)
      .border_color(choices.playable ? accentLine() : palette.border)
      .flex()
      .flex_col()
      .justify_between()
      .px(4)
      .py(choices.covered ? 1 : 4)
      .text_color(suit.color(palette))
      .when(Boolean(choices.playable), (element) =>
        element.cursor_pointer().hover((style) => style.bg(palette.selected)),
      )
      .when(Boolean(choices.onClick), (element) =>
        element.on_click((_event, cx) => {
          choices.onClick();
          cx.notify();
        }),
      )
      .when(Boolean(FACES[card.rank]), (element) =>
        element.tooltip(`${FACES[card.rank][1]} of ${suit.name}`),
      )
      .child(
        choices.covered
          ? div().child(`${label(card.rank)} ${suit.name}`)
          : div().text_size(BIG).line_height("34px").child(label(card.rank)),
      )
      .child(div().flex().justify_end().child(suit.name));
  }

  render(_cx) {
    const palette = colors();
    const stalls = this.stalls.map((stall, index) =>
      div()
        .relative()
        .w(CARD_WIDTH)
        .h(CARD_HEIGHT + 4 * 20)
        .children(
          stall.map((card, position) => {
            const topCard = position === stall.length - 1;
            const playable = topCard && !this.over && neighbors(card.rank, this.top.rank);
            return div()
              .absolute()
              .top(position * 20)
              .left(0)
              .child(
                this.card(card, `stall-${index}-${position}`, {
                  covered: !topCard,
                  playable,
                  onClick: playable
                    ? () => {
                        this.basket.push(stall.pop());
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
      .w(CARD_WIDTH)
      .h(CARD_HEIGHT)
      .border(2)
      .border_color(palette.border)
      .bg(this.cart.length ? palette.accent : palette.canvas)
      .text_color(palette.accent_foreground)
      .flex()
      .items_center()
      .justify_center()
      .when(this.cart.length > 0 && !this.over, (element) =>
        element.cursor_pointer().on_click((_event, cx) => {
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
      .bg(palette.canvas)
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
                    this.over === "won"
                      ? palette.done
                      : this.over === "lost"
                        ? palette.blocked
                        : palette.muted,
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
    return gameFrame("market", best("market") ? `${best("market")} won` : "", body);
  }
}
