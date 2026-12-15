// Closing a tab or a space from the dock, the way a pane closes from its title bar: Tompel asks
// first when the confirmations setting says so (tompel.js decides), and swats once it's done.

import { panes, spaces, run, setShared, home } from "herdr";
import { options, confirmDialog } from "./kit.js";
import { closing } from "./tompel.js";
import { tabLabel } from "./labels.js";

/** The programs still running in these tabs, by name. Shells don't count. */
const runningIn = (tabIds) =>
  panes()
    .filter((pane) => tabIds.has(pane.tab) && pane.terminal && pane.program && !pane.program.shell)
    .map((pane) => pane.program.name);

function ask(decision, command, args) {
  if (!decision.ask) {
    run(command, args);
    setShared("deskmate.did", { pose: "swat", at: Date.now() });
    return;
  }
  confirmDialog({ title: decision.title, text: decision.text, command, args, yes: "Close it" });
}

/** Closes the tab or space with this id (`kind`: "tab" or "space"), asking first if need be. */
export function close(kind, id) {
  const confirm = options().confirm;
  if (kind === "space") {
    const space = spaces().find((candidate) => candidate.id === id);
    if (!space) return;
    const running = runningIn(new Set((space.tabs ?? []).map((tab) => tab.id)));
    // Herdr asks before closing a space too; Tompel has asked already, or was told not to.
    ask(closing({ kind, name: space.name, running, confirm }), "space.close", {
      id,
      confirmed: true,
    });
  } else {
    const tab = spaces()
      .flatMap((space) => space.tabs ?? [])
      .find((candidate) => candidate.id === id);
    if (!tab) return;
    ask(
      closing({
        kind,
        name: tabLabel(tab, panes(), home()),
        running: runningIn(new Set([id])),
        confirm,
      }),
      "tab.close",
      {
        id,
      },
    );
  }
}
