#!/bin/sh
# The optional theme that goes with Dessert. theme/install.sh   theme/install.sh --uninstall
set -eu
cd "$(dirname "$0")"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
BEFORE="$CONF/dessert/theme-before"      # what was in use, to go back to it
PARTS="color-schemes/MeatloafDark.colors konsole/Meatloaf.profile konsole/MeatloafTramonto.colorscheme
plasma/desktoptheme/meatloaf plasma/look-and-feel/org.carlo.meatloaf plasma/plasmoids/org.carlo.sysmonitor plasma/plasmoids/org.carlo.gnomon"
. ./shared.sh

# name | file | group | key | ours | Plasma's own
SETTINGS="colors|kdeglobals|General|ColorScheme|MeatloafDark|BreezeLight
panels|plasmarc|Theme|name|meatloaf|default
splash|ksplashrc|KSplash|Theme|org.carlo.meatloaf|org.kde.breeze.desktop
icons|kdeglobals|Icons|Theme|Meatloaf|breeze
cursors|kcminputrc|Mouse|cursorTheme|$CURSORS|breeze_cursors
sounds|kdeglobals|Sounds|Theme|deserto|ocean
konsole|konsolerc|Desktop Entry|DefaultProfile|Meatloaf.profile|"

get() { kreadconfig6 --file "$1" --group "$2" --key "$3"; }
write() { if [ "$4" ]; then kwriteconfig6 --notify --file "$1" --group "$2" --key "$3" "$4"; else kwriteconfig6 --file "$1" --group "$2" --key "$3" --delete; fi; }
# name file group key value: the tools of Plasma, which also tell the running programs, where there is one
apply() {
    case "$1" in
        colors) plasma-apply-colorscheme "$5" ;;
        panels) plasma-apply-desktoptheme "$5" ;;
        cursors) plasma-apply-cursortheme "$5" ;;
        icons)
            for t in /usr/libexec /usr/lib /usr/lib64/libexec /usr/lib/*/libexec; do
                if [ -x "$t/plasma-changeicons" ]; then "$t/plasma-changeicons" "$5"; return; fi
            done
            write "$2" "$3" "$4" "$5" ;;
        *) write "$2" "$3" "$4" "$5" ;;
    esac </dev/null
}

if [ "${1:-}" = --uninstall ]; then
    [ -e "$BEFORE" ] || { echo "The theme was not installed from here." >&2; exit 1; }
    # only what is still ours: a choice made since then stays; what was there before may be gone
    echo "$SETTINGS" | while IFS='|' read -r name file group key ours own; do
        [ "$(get "$file" "$group" "$key")" = "$ours" ] || continue
        was=$(sed -n "s/^$name=//p" "$BEFORE")
        apply "$name" "$file" "$group" "$key" "${was:-$own}" || apply "$name" "$file" "$group" "$key" "$own"
    done
    for p in $PARTS; do rm -rf "${DATA:?}/$p"; done
    drop_shared
    rm -f "$BEFORE"
    echo "Theme removed."
    exit 0
fi

mkdir -p "$CONF/dessert"; touch "$BEFORE"
echo "$SETTINGS" | while IFS='|' read -r name file group key ours own; do
    if grep -q "^$name=" "$BEFORE"; then continue; fi
    was=$(get "$file" "$group" "$key")
    # ours already: go back to Plasma's own
    [ "$was" != "$ours" ] || was=$own
    echo "$name=$was" >> "$BEFORE"
done

for p in $PARTS; do
    mkdir -p "$(dirname "$DATA/$p")"
    rm -rf "${DATA:?}/$p"; cp -r "$p" "$DATA/$p"
done
put_shared

echo "$SETTINGS" | while IFS='|' read -r name file group key ours own; do
    apply "$name" "$file" "$group" "$key" "$ours" || echo "$name: not applied, choose it in System Settings" >&2
done
# the desert shows through this Konsole, so a maximised one must not stop it
if [ -e "$CONF/dessert/config.yaml" ]; then sed -i 's/^\( *see_through: \)""/\1konsole/' "$CONF/dessert/config.yaml"; fi
echo "Theme installed. Open a new Konsole to see it; the system monitor and the sundial are among the widgets."
echo "For the login screen too (SDDM): sudo theme/login.sh"
