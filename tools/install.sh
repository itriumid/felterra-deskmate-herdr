#!/bin/sh
# Installs Deskmate for Herdr into Herdr's home folder for development: links the layout, the
# mod and the themes back to this checkout, so a change here shows up when Herdr reloads.
# Pass --copy to copy instead (for a Herdr that doesn't follow links, or to stop tracking).
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
home=${HERDR_APP_HOME:-$HOME/.config/herdr-app}
[ -d "$home" ] || { echo "No Herdr home at $home. Open Herdr once, or set HERDR_APP_HOME." >&2; exit 1; }
mkdir -p "$home/layouts" "$home/mods" "$home/themes"
put() {
  if [ "${1:-}" = "--copy" ]; then
    # Copy beside the old one first, and swap only once the copy is whole, so a failed or
    # interrupted copy leaves the working install where it was.
    rm -rf "$3.new"
    cp -R "$2" "$3.new"
    rm -rf "$3"
    mv "$3.new" "$3"
    return
  fi
  # A copy left by --copy: replace it, or ln would put the link inside the folder.
  if [ -e "$3" ] && [ ! -L "$3" ]; then rm -rf "$3"; fi
  ln -sfn "$2" "$3"
}
mode=${1:-}
put "$mode" "$here/layouts/deskmate.json" "$home/layouts/deskmate.json"
put "$mode" "$here/layouts/deskmate.svg" "$home/layouts/deskmate.svg"
put "$mode" "$here/mods/deskmate" "$home/mods/deskmate"
# Every theme: Rhodonite's, the layout's own, and the Catppuccin flavors for Herdr's theme picker.
for theme in "$here"/themes/*.json; do
  put "$mode" "$theme" "$home/themes/$(basename "$theme")"
done
echo "Installed into $home. Pick Deskmate in Herdr's Settings › Look, or run:"
echo "  herdr-app do layout.switch '{\"name\":\"deskmate\"}'"
