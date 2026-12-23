#!/bin/sh
# The optional theme that goes with Dessert, for GNOME. gnome/theme.sh   gnome/theme.sh --uninstall
set -eu
cd "$(dirname "$0")/theme"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
BEFORE="$CONF/dessert/theme-before-gnome"      # what was in use, to go back to it
GTK="$CONF/gtk-4.0"
PALETTES="$DATA/org.gnome.Ptyxis/palettes"
IMPORT='@import url("meatloaf.css");'
UI=org.gnome.desktop.interface

# Ptyxis keeps its colours in the profile; no profile until it has been opened once
PROFILE=
if gsettings list-schemas | grep -qx org.gnome.Ptyxis; then
    id=$(gsettings get org.gnome.Ptyxis default-profile-uuid | tr -d "'")
    [ -z "$id" ] || PROFILE="org.gnome.Ptyxis.Profile:/org/gnome/Ptyxis/Profiles/$id/"
fi

before() { sed -n "s/^$1=//p" "$BEFORE"; }
# schema key ours saved: only what is still ours goes back; a choice made since then stays
back() {
    if [ "$(gsettings get "$1" "$2")" = "$3" ]; then
        v=$(before "$4")
        if [ "$v" ]; then gsettings set "$1" "$2" "$v"; else gsettings reset "$1" "$2"; fi
    fi
}
# gtk.css without our line, written in place: it may be a link into somebody's dotfiles
without() {
    [ -e "$GTK/gtk.css" ] || return 0
    rest=$(grep -vxF "$IMPORT" "$GTK/gtk.css" || true)
    printf '%s' "${rest:+$rest
}" > "$GTK/gtk.css"
}

if [ "${1:-}" = --uninstall ]; then
    [ -e "$BEFORE" ] || { echo "The theme was not installed from here." >&2; exit 1; }
    back $UI color-scheme "'prefer-dark'" scheme
    back $UI accent-color "'orange'" accent
    if [ "$PROFILE" ]; then
        back "$PROFILE" palette "'meatloaf'" palette
        back "$PROFILE" opacity 0.25 opacity
    fi
    without
    [ -s "$GTK/gtk.css" ] || rm -f "$GTK/gtk.css"
    rm -f "$GTK/meatloaf.css" "$PALETTES/meatloaf.palette" "$BEFORE"
    echo "Theme removed."
    exit 0
fi

mkdir -p "$CONF/dessert" "$GTK" "$PALETTES"
[ -e "$BEFORE" ] || printf 'scheme=%s\naccent=%s\n' "$(gsettings get $UI color-scheme)" "$(gsettings get $UI accent-color)" > "$BEFORE"
if [ "$PROFILE" ] && ! grep -q '^palette=' "$BEFORE"; then
    printf 'palette=%s\nopacity=%s\n' "$(gsettings get "$PROFILE" palette)" "$(gsettings get "$PROFILE" opacity)" >> "$BEFORE"
fi

cp meatloaf.css "$GTK/"
cp meatloaf.palette "$PALETTES/"
# an @import counts only at the top of the file
without
rest=$(cat "$GTK/gtk.css" 2>/dev/null || true)
printf '%s\n' "$IMPORT" ${rest:+"$rest"} > "$GTK/gtk.css"

gsettings set $UI color-scheme prefer-dark
gsettings set $UI accent-color orange
if [ "$PROFILE" ]; then
    gsettings set "$PROFILE" palette meatloaf
    gsettings set "$PROFILE" opacity 0.25
else
    echo "Ptyxis has no profile yet: open it once and run gnome/theme.sh for its colours."
fi
echo "Theme installed. Applications take the colours when they are opened again."
