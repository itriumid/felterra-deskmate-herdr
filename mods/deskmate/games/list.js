// The games: their names, a line about each, and their window sizes. Kept apart from the
// drawing code so menus can list them without loading any game.

export const GAMES = {
  peat: {
    title: "Peat Patrol",
    blurb: "Find the smoldering peat. Dam the drains.",
    width: 316,
    height: 360,
  },
  fireflies: {
    title: "Firefly Catch",
    blurb: "Thirty seconds of fireflies. They fly home when your agent finishes.",
    width: 420,
    height: 330,
  },
  hop: {
    title: "Rooftop Hop",
    blurb: "Tompel hops the bamboo poles over the village at dusk.",
    width: 420,
    height: 380,
  },
  market: {
    title: "Market Day",
    blurb: "Trade cards one up or one down. Clear the market stalls.",
    width: 610,
    height: 500,
  },
  harvest: {
    title: "Harvest Watch",
    blurb: "Type the words to shoo the pests off the rice before they reach the granary.",
    width: 520,
    height: 420,
  },
  machine: {
    title: "The Elder's Machine",
    blurb: "The Elder's pinball table, with the Great Tiger as a bumper.",
    width: 360,
    height: 560,
  },
};

/** The overlay that opens a game in its own window. */
export const gameWindow = (game) => ({
  mod: "deskmate",
  props: { role: "game", game },
  kind: "window",
  key: `deskmate-game-${game}`,
  frame: "none",
  width: GAMES[game].width,
  height: GAMES[game].height,
});
