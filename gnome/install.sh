#!/bin/sh
# Install or update Dessert on GNOME 49, 50 or 51 for this user (experimental). gnome/install.sh [--theme]   gnome/install.sh --uninstall
set -eu
cd "$(dirname "$0")"
ID=dessert@carloalbertogiordano.github.io
DIR="${XDG_DATA_HOME:-$HOME/.local/share}/gnome-shell/extensions"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
UNITS="$CONF/systemd/user"

case "${1:-}" in ""|--theme|--uninstall) ;; *) echo "Unknown option: $1" >&2; exit 1 ;; esac

if [ "${1:-}" = --uninstall ]; then
    [ ! -e "$CONF/dessert/theme-before-gnome" ] || ./theme.sh --uninstall
    gnome-extensions disable "$ID" 2>/dev/null || true
    systemctl --user disable --now dessert-locate.timer 2>/dev/null || true
    rm -f "$HOME/.local/bin/dessert" "$UNITS/dessert-locate.service" "$UNITS/dessert-locate.timer"
    rm -rf "${DIR:?}/$ID"
    echo "Dessert removed. Your settings are still in $CONF/dessert."
    exit 0
fi

python3 -c 'import PySide6.QtQuick, PySide6.QtDBus' || { echo "Dessert needs PySide6 (Fedora: python3-pyside6)." >&2; exit 1; }
mkdir -p "$DIR" "$HOME/.local/bin" "$UNITS" "$CONF/dessert"
rm -rf "$DIR/.$ID.new"; mkdir "$DIR/.$ID.new"
cp -r extension.js metadata.json host.py Desk.qml qml "$DIR/.$ID.new/"
cp -r ../package/contents/ui "$DIR/.$ID.new/scene"
cp watch/*.qml "$DIR/.$ID.new/scene/watch/"
rm -rf "${DIR:?}/$ID"; mv "$DIR/.$ID.new" "$DIR/$ID"

install -m 755 ../bin/dessert "$HOME/.local/bin/dessert"
install -m 644 ../systemd/dessert-locate.service ../systemd/dessert-locate.timer "$UNITS/"
[ -e "$CONF/dessert/config.yaml" ] || cp ../config.example.yaml "$CONF/dessert/config.yaml"
systemctl --user daemon-reload && systemctl --user enable --now dessert-locate.timer || echo "No systemd: run 'dessert locate' yourself, or set 'place' in the settings."
if [ "${1:-}" = --theme ]; then ./theme.sh; fi
echo "Copied. Log out and in again, then: gnome-extensions enable $ID"
echo "Experimental: please report bugs with the log, see gnome/README.md"
