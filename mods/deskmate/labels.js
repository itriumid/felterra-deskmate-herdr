// What a tab is called on screen, worked out from Herdr's tabs and panes only. Nothing here
// touches the screen, so tests can run it directly (tests/labels.test.mjs).

/** The last part of a path: "felterra-deskmate-herdr" from ".../felterra-deskmate-herdr/". */
const lastPart = (path) => path.replace(/\/+$/, "").split("/").at(-1) || "/";

/**
 * A tab's label. A tab someone named keeps its name. One Herdr only numbered (its name all
 * digits) is called after the folder its focused terminal is in, else its first terminal's that
 * has one, and follows it as that terminal moves; "~" for the home folder. With no folder to go
 * by, the number stays. Herdr's own name is never changed, so renaming the tab always wins.
 */
export function tabLabel(tab, panes, home) {
  const name = tab?.name ?? "";
  if (!/^\d+$/.test(name)) return name;
  const own = (panes ?? []).filter((pane) => pane.tab === tab.id && pane.cwd);
  const cwd = (own.find((pane) => pane.focused) ?? own[0])?.cwd;
  if (!cwd) return name;
  if (home && cwd.replace(/\/+$/, "") === home.replace(/\/+$/, "")) return "~";
  return lastPart(cwd);
}
