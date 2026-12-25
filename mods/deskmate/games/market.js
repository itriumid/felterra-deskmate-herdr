// Market Day, a patience game. Seven stalls hold five cards each, face up. Trade a stall's top
// card onto the basket when it's one higher or one lower than the basket's card (the market
// never closes: the Elder and the 1 are neighbors). Stuck? Draw from the cart. Clear every
// stall to win.
//
// Four suits from the village (fish, yarn, bells, paws), ranks 1 to 10, then Patch, Granny
// Whiskers and the Elder.

import { div } from "gpui-kit";
import { colors, button, accentLine, best, keepBest, sprite, BIG } from "../kit.js";
import { gameFrame } from "./frame.js";
import { AWNING, CART, SUITS as PICTURES } from "./art.js";

// Each suit is told by its picture first; the colors are the four furthest apart in every theme.
const SUITS = [
  { name: "fish", color: (palette) => palette.ansi4 },
  { name: "yarn", color: (palette) => palette.ansi1 },
  { name: "bells", color: (palette) => palette.ansi3 },
  { name: "paws", color: (palette) => palette.ansi2 },
];
const FACES = { 11: ["P", "Patch"], 12: ["G", "Granny Whiskers"], 13: ["E", "the Elder"] };
const CARD_WIDTH = 72;
const CARD_HEIGHT = 96;
const COVERED = 24; // px of a covered card left showing
const AWNING_CELL = 4;
const STRIPES = { a: "#4f8a85", b: "#e6c27a" }; // not the accent, which marks a card to play

const label = (rank) => FACES[rank]?.[0] ?? String(rank);
/** "Patch of fish", "7 of bells". */
const cardName = (card) => `${FACES[card.rank]?.[1] ?? card.rank} of ${SUITS[card.suit].name}`;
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

  /** A suit's picture, `cell` pixels to a cell. */
  picture(suit, cell) {
    const { name, color } = SUITS[suit];
    const rows = PICTURES[name];
    return div()
      .relative()
      .flex_none()
      .w(rows[0].length * cell)
      .h(rows.length * cell)
      .children(sprite(rows, { "#": color(colors()) }, cell));
  }

  card(card, id, choices = {}) {
    const palette = colors();
    return (
      div()
        .id(id)
        .role(choices.playable ? "button" : "image")
        .accessibility_label(cardName(card))
        .w(CARD_WIDTH)
        .h(CARD_HEIGHT)
        .bg(palette.popover)
        .border(2)
        .border_color(choices.playable ? accentLine() : palette.border)
        .flex()
        .flex_col()
        .justify_between()
        .px(6)
        .py(choices.covered ? 1 : 4)
        .text_color(palette.foreground)
        .when(Boolean(choices.playable), (element) =>
          element.cursor_pointer().hover((style) => style.bg(palette.selected)),
        )
        .when(Boolean(choices.onClick), (element) =>
          element.on_click((_event, cx) => {
            choices.onClick();
            cx.notify();
          }),
        )
        .when(Boolean(FACES[card.rank]), (element) => element.tooltip(cardName(card)))
        // Covered, a card shows its rank and its suit in the strip above the next one.
        .when(Boolean(choices.covered), (element) =>
          element.child(
            div()
              .flex()
              .items_center()
              .justify_between()
              .child(label(card.rank))
              .child(this.picture(card.suit, 2)),
          ),
        )
        .when(!choices.covered, (element) =>
          element
            .child(div().text_size(BIG).line_height("34px").child(label(card.rank)))
            .child(div().flex().justify_end().child(this.picture(card.suit, 4))),
        )
    );
  }

  /** What stands in the lower row, with its name under it. */
  named(name, element) {
    return div()
      .flex()
      .flex_col()
      .items_center()
      .gap(4)
      .child(element)
      .child(div().text_color(colors().muted).child(name));
  }

  render(_cx) {
    const palette = colors();
    const stalls = this.stalls.map((stall, index) =>
      div()
        .relative()
        .w(CARD_WIDTH)
        .h(CARD_HEIGHT + 4 * COVERED)
        .when(!stall.length, (element) =>
          element.child(
            div()
              .w(CARD_WIDTH)
              .h(CARD_HEIGHT)
              .flex()
              .items_center()
              .justify_center()
              .text_color(palette.muted)
              .child("Sold"),
          ),
        )
        .children(
          stall.map((card, position) => {
            const topCard = position === stall.length - 1;
            const playable = topCard && !this.over && neighbors(card.rank, this.top.rank);
            return div()
              .absolute()
              .top(position * COVERED)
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
    const awnings = this.stalls.map(() =>
      div()
        .relative()
        .w(CARD_WIDTH)
        .h(AWNING.length * AWNING_CELL)
        .children(sprite(AWNING, STRIPES, AWNING_CELL)),
    );
    const drawable = this.cart.length > 0 && !this.over;
    const cart = div()
      .id("cart")
      .role("button")
      .accessibility_label(
        this.cart.length ? `Draw from the cart, ${this.cart.length} left` : "The cart is empty",
      )
      .w(CARD_WIDTH)
      .h(CARD_HEIGHT)
      .border(2)
      .border_color(palette.border)
      .bg(this.cart.length ? palette.accent : palette.canvas)
      .text_color(this.cart.length ? palette.accent_foreground : palette.muted)
      .flex()
      .flex_col()
      .items_center()
      .justify_center()
      .gap(6)
      .when(drawable, (element) =>
        element
          .cursor_pointer()
          .hover((style) => style.border_color(accentLine()))
          .tooltip("Draw a card")
          .on_click((_event, cx) => {
            this.basket.push(this.cart.pop());
            this.check();
            cx.notify();
          }),
      )
      .when(this.cart.length > 0, (element) =>
        element.child(
          div()
            .relative()
            .w(CART[0].length * 4)
            .h(CART.length * 4)
            .children(sprite(CART, { "#": palette.accent_foreground }, 4)),
        ),
      )
      .child(this.cart.length ? `${this.cart.length} left` : "Empty");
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
      .items_center()
      .gap(14)
      .p(12)
      .bg(palette.canvas)
      .child(
        div()
          .flex()
          .flex_col()
          .gap(4)
          .child(div().flex().gap(10).children(awnings))
          .child(div().flex().gap(10).children(stalls)),
      )
      .child(
        div()
          .w(7 * CARD_WIDTH + 6 * 10)
          .flex()
          .gap(10)
          .child(this.named("Cart", cart))
          .child(this.named("Basket", this.card(this.top, "basket")))
          .child(
            div()
              .flex()
              .flex_col()
              .items_start()
              .justify_center()
              .h(CARD_HEIGHT)
              .pl(8)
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
