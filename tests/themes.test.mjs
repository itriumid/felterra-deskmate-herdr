// The themes are written by tools/build-themes.mjs from @itrium/palettes. This fails when a
// committed theme was edited by hand, or the package changed and `npm run themes` wasn't rerun.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FILES, render, MODULE, renderModule } from "../tools/build-themes.mjs";

for (const [scheme, file] of Object.entries(FILES)) {
  test(`${file} is what @itrium/palettes gives`, () => {
    assert.equal(
      readFileSync(new URL(`../${file}`, import.meta.url), "utf8"),
      render(scheme),
      `run npm run themes`,
    );
  });
}
test(`${MODULE} is what @itrium/palettes gives`, () => {
  assert.equal(
    readFileSync(new URL(`../${MODULE}`, import.meta.url), "utf8"),
    renderModule(),
    `run npm run themes`,
  );
});
