#!/bin/sh
# The login screen in the colours of the theme: SDDM with its Breeze theme. sudo theme/login.sh   sudo theme/login.sh --uninstall
# It is seen at the next login. DESTDIR=folder tries it on a copy.
set -eu
cd "$(dirname "$0")"
D="${DESTDIR:-}"
[ "$D" ] || [ "$(id -u)" = 0 ] || { echo "Run it with sudo." >&2; exit 1; }
BREEZE="$D/usr/share/sddm/themes/breeze"
KEPT="$D/var/lib/dessert-login"          # the files as they were
USER_CONF="$BREEZE/theme.conf.user"
GLOBALS="$D/var/lib/sddm/.config/kdeglobals"
OURS="$D/etc/sddm.conf.d/zz-dessert.conf"

if [ "${1:-}" = --uninstall ]; then
    [ -d "$KEPT" ] || { echo "The login screen was not changed from here." >&2; exit 1; }
    if [ -e "$KEPT/theme.conf.user" ]; then cp -p "$KEPT/theme.conf.user" "$USER_CONF"; else rm -f "$USER_CONF"; fi
    if [ -e "$KEPT/kdeglobals" ]; then cp -p "$KEPT/kdeglobals" "$GLOBALS"; else rm -f "$GLOBALS"; fi
    rm -f "$OURS" "$BREEZE/dessert-night.jpg"
    rm -r "$KEPT"
    echo "The login screen is as it was."
    exit 0
fi

[ -d "$BREEZE" ] && [ -d "$D/var/lib/sddm" ] || { echo "SDDM with its Breeze theme is not here (sddm-breeze); nothing changed." >&2; exit 1; }
if [ ! -d "$KEPT" ]; then
    mkdir -p "$KEPT.new"
    for f in "$USER_CONF" "$GLOBALS"; do if [ -e "$f" ]; then cp -p "$f" "$KEPT.new/"; fi; done
    mv "$KEPT.new" "$KEPT"
fi
mkdir -p "$(dirname "$OURS")" "$(dirname "$GLOBALS")"
install -m 644 login/dunes-night.jpg "$BREEZE/dessert-night.jpg"
printf '[General]\nbackground=dessert-night.jpg\nshowClock=true\ntype=image\n' > "$USER_CONF"
install -m 644 color-schemes/MeatloafDark.colors "$GLOBALS"
[ "$D" ] || chown sddm:sddm "$(dirname "$GLOBALS")" "$GLOBALS"
printf '[Theme]\nCurrent=breeze\n' > "$OURS"
echo "Done; you will see it at the next login. Back to how it was: sudo theme/login.sh --uninstall"
