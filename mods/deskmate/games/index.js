// The games role: props { game } picks one. Each game is its own class with init and render.

import { props } from "herdr";
import Peat from "./peat.js";
import Fireflies from "./fireflies.js";
import Hop from "./hop.js";
import Market from "./market.js";
import Machine from "./machine.js";
import Harvest from "./harvest.js";

const GAMES = {
  peat: Peat,
  fireflies: Fireflies,
  hop: Hop,
  market: Market,
  harvest: Harvest,
  machine: Machine,
};

export default class Game {
  init(properties, cx) {
    const Kind = GAMES[(props() ?? properties ?? {}).game] ?? Peat;
    this.game = new Kind();
    this.game.init(properties, cx);
  }

  render(cx) {
    return this.game.render(cx);
  }

  close() {
    this.game.task?.cancel?.();
  }
}
