#!/bin/sh
# Install or update Dessert for this user. ./install.sh [--no-wallpaper] [--theme]   ./install.sh --uninstall
set -eu
cd "$(dirname "$0")"
ID=io.github.carloalbertogiordano.dessert
DATA="${XDG_DATA_HOME:-$HOME/.local/share}/plasma/wallpapers"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
UNITS="$CONF/systemd/user"

WALLPAPER=1 THEME="" UNINSTALL=""
for a; do case "$a" in
    --no-wallpaper) WALLPAPER= ;;
    --theme) THEME=1 ;;
    --uninstall) UNINSTALL=1 ;;
    *) echo "Unknown option: $a" >&2; exit 1 ;;
esac; done

if [ "$UNINSTALL" ]; then
    [ ! -e "$CONF/dessert/theme-before" ] || theme/install.sh --uninstall
    systemctl --user disable --now dessert-locate.timer 2>/dev/null || true
    rm -f "$HOME/.local/bin/dessert" "$UNITS/dessert-locate.service" "$UNITS/dessert-locate.timer"
    rm -rf "${DATA:?}/$ID"
    echo "Dessert removed. Your settings are still in $CONF/dessert. Choose another wallpaper in System Settings."
    exit 0
fi

# asking plasmashell for its version needs a session, and crashes some versions without one
command -v plasmashell >/dev/null && command -v kwriteconfig6 >/dev/null || { echo "Dessert needs KDE Plasma 6." >&2; exit 1; }

# a new copy next to the old one, then swap: a failed copy never leaves half a wallpaper
mkdir -p "$DATA" "$HOME/.local/bin" "$UNITS" "$CONF/dessert"
rm -rf "$DATA/.$ID.new"; cp -R package "$DATA/.$ID.new"
# Plasma keeps scripts and shaders it has already read: folders named after this version make it read the new ones
V=$(find package/contents/ui -type f -exec cksum {} + | sort | cksum | cut -d' ' -f1)
U="$DATA/.$ID.new/contents/ui"
for d in lib parts shaders watch; do mv "$U/$d" "$U/$d-$V"; done
sed -i "s#\"\(\.\./\)\?\(lib\|shaders\|watch\)/#\"\1\2-$V/#g; s#import \"parts\"#import \"parts-$V\"#" "$U/Scene.qml" "$U"/parts-*/*.qml
ln -s "lib-$V" "$U/lib"
rm -rf "${DATA:?}/$ID"; mv "$DATA/.$ID.new" "$DATA/$ID"

install -m 755 bin/dessert "$HOME/.local/bin/dessert"
install -m 644 systemd/dessert-locate.service systemd/dessert-locate.timer "$UNITS/"
[ -e "$CONF/dessert/config.yaml" ] || cp config.example.yaml "$CONF/dessert/config.yaml"
systemctl --user daemon-reload && systemctl --user enable --now dessert-locate.timer || echo "No systemd: run 'dessert locate' yourself, or set 'place' in the settings."

forget() { dbus-send --session --dest=org.kde.KWin /Scripting org.kde.kwin.Scripting.unloadScript string:dessert 2>/dev/null || true; }      # KWin keeps the script of the version before
if [ "$WALLPAPER" ]; then "$HOME/.local/bin/dessert" set-wallpaper; forget; "$HOME/.local/bin/dessert" reload; fi
if [ "$THEME" ]; then theme/install.sh; fi
echo "Dessert is ready. Settings: $CONF/dessert/config.yaml"
