// Felterra: Deskmate for Herdr. One mod in roles, the way the layout places it:
//   topbar   the bar along the top: the menu, what's shown, the agent board, the clock
//   dock     the desk's bottom edge: spaces and tabs as tiles, and Tompel, who lives there
//   pane     each window's title bar
//   confirm  Tompel asking before he ends something (a dialog)
//   notes    everything Tompel noticed (a window)
//   menu     a popup menu
//   game     one of the games (props.game), in its own window
// Herdr also sends its notifications here (the layout's "toast"); those arrive with a title
// and no role.

import { View, div } from "gpui-kit";
import { props } from "herdr";
import TopBar from "./topbar.js";
import Dock from "./dock.js";
import PaneBar from "./pane.js";
import Confirm from "./confirm.js";
import Notes from "./notes.js";
import Toast from "./toast.js";
import Menu from "./menu.js";
import Game from "./games/index.js";

const ROLES = {
  topbar: TopBar,
  dock: Dock,
  pane: PaneBar,
  confirm: Confirm,
  notes: Notes,
  menu: Menu,
  game: Game,
};

export default class Deskmate extends View {
  init(initial, cx) {
    const properties = props() ?? initial ?? {};
    const Role = ROLES[properties.role] ?? (properties.title !== undefined ? Toast : null);
    this.role = Role ? new Role() : null;
    this.role?.init?.(properties, cx);
  }

  render(cx) {
    if (!this.role) return div().child(`deskmate: no role "${props()?.role}"`);
    return this.role.render(cx);
  }

  async close(cx) {
    await this.role?.close?.(cx);
  }
}
