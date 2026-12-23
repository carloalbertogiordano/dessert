#!/bin/sh
# Installs and removes the GNOME theme in an empty home. Without the schemas of Ptyxis its part is skipped.
set -eu
cd "$(dirname "$0")/.."
HOME=$(mktemp -d); export HOME GSETTINGS_BACKEND=keyfile
trap 'rm -rf "$HOME"' EXIT
export XDG_CONFIG_HOME="$HOME/.config" XDG_DATA_HOME="$HOME/.local/share"
UI=org.gnome.desktop.interface
P=org.gnome.Ptyxis.Profile:/org/gnome/Ptyxis/Profiles/abc/
CSS="$XDG_CONFIG_HOME/gtk-4.0/gtk.css"
is() { v=$(gsettings get "$1" "$2"); [ "$v" = "$3" ] || { echo "$2: $v, not $3" >&2; exit 1; }; }
ptyxis() { gsettings list-schemas | grep -qx org.gnome.Ptyxis; }

mkdir -p "$HOME/dotfiles" "$XDG_CONFIG_HOME/gtk-4.0"
echo 'window { color: red; }' > "$HOME/dotfiles/gtk.css"; ln -s "$HOME/dotfiles/gtk.css" "$CSS"
gsettings set $UI accent-color pink; gsettings set $UI icon-theme Papirus
gnome/theme.sh                                  # before Ptyxis has a profile
if ptyxis; then gsettings set org.gnome.Ptyxis default-profile-uuid abc; gsettings set $P opacity 0.9; fi
gnome/theme.sh; gnome/theme.sh                  # an update must not forget what was there before
is $UI color-scheme "'prefer-dark'"
is $UI accent-color "'orange'"
is $UI icon-theme "'Meatloaf'"
is $UI cursor-theme "'Bibata-Modern-Meatloaf'"
is org.gnome.desktop.sound theme-name "'deserto'"
[ -e "$HOME/.icons/Bibata-Modern-Meatloaf/cursors/left_ptr" ]
[ "$(head -1 "$CSS")" = '@import url("meatloaf.css");' ] && [ "$(wc -l < "$CSS")" = 2 ]
if ptyxis; then is $P palette "'meatloaf'"; is $P opacity 0.25; gsettings set $P palette dracula; fi

gnome/theme.sh --uninstall
is $UI color-scheme "'default'"
is $UI accent-color "'pink'"
is $UI icon-theme "'Papirus'"
is org.gnome.desktop.sound theme-name "'freedesktop'"
if ptyxis; then is $P palette "'dracula'"; is $P opacity 0.90000000000000002; fi      # dracula was chosen later: stays
[ -L "$CSS" ] && [ "$(cat "$CSS")" = 'window { color: red; }' ]
[ -z "$(find "$HOME" -iname '*meatloaf*' -o -name deserto)" ]
echo "gnome theme: ok$(ptyxis || echo ' (without Ptyxis)')"
