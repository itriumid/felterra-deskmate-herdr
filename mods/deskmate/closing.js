// Closing a tab or a space from the dock, the way a pane closes from its title bar: Tompel asks
// first when the confirmations setting says so (tompel.js decides), and swats once it's done.

import { panes, spaces, run, openOverlay, setShared } from "herdr";
import { options } from "./kit.js";
import { closing } from "./tompel.js";

/** The programs still running in these tabs, by name. Shells don't count. */
const runningIn = (tabIds) => panes().filter((p) => tabIds.has(p.tab) && p.terminal && p.program && !p.program.shell).map((p) => p.program.name);

function ask(decision, command, args) {
  if (!decision.ask) {
    run(command, args);
    setShared("deskmate.did", { pose: "swat", at: Date.now() });
    return;
  }
  openOverlay({
    mod: "deskmate",
    kind: "dialog",
    frame: "none",
    props: { role: "confirm", title: decision.title, text: decision.text, command, args, yes: "Close it" },
  });
}

/** Closes the tab or space with this id (`kind`: "tab" or "space"), asking first if need be. */
export function close(kind, id) {
  const confirm = options().confirm;
  if (kind === "space") {
    const s = spaces().find((x) => x.id === id);
    if (!s) return;
    const running = runningIn(new Set((s.tabs ?? []).map((t) => t.id)));
    // Herdr asks before closing a space too; Tompel has asked already, or was told not to.
    ask(closing({ kind, name: s.name, running, confirm }), "space.close", { id, confirmed: true });
  } else {
    const t = spaces().flatMap((x) => x.tabs ?? []).find((x) => x.id === id);
    if (!t) return;
    ask(closing({ kind, name: t.name, running: runningIn(new Set([id])), confirm }), "tab.close", { id });
  }
}
