#!/bin/sh
# The optional theme that goes with Dessert. theme/install.sh   theme/install.sh --uninstall
set -eu
cd "$(dirname "$0")"
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"
BEFORE="$CONF/dessert/theme-before"      # what was in use, to go back to it
PARTS="color-schemes/MeatloafDark.colors konsole/Meatloaf.profile konsole/MeatloafTramonto.colorscheme
plasma/desktoptheme/meatloaf plasma/look-and-feel/org.carlo.meatloaf plasma/plasmoids/org.carlo.sysmonitor"

get() { kreadconfig6 --file "$1" --group "$2" --key "$3"; }
before() { sed -n "s/^$1=//p" "$BEFORE"; }

if [ "${1:-}" = --uninstall ]; then
    [ -e "$BEFORE" ] || { echo "The theme was not installed from here." >&2; exit 1; }
    # only what is still ours: a choice made since then stays; what was there before may be gone
    if [ "$(get kdeglobals General ColorScheme)" = MeatloafDark ]; then plasma-apply-colorscheme "$(before colors)" || plasma-apply-colorscheme BreezeLight; fi
    if [ "$(get plasmarc Theme name)" = meatloaf ]; then plasma-apply-desktoptheme "$(before panels)" || plasma-apply-desktoptheme default; fi
    if [ "$(get ksplashrc KSplash Theme)" = org.carlo.meatloaf ]; then kwriteconfig6 --file ksplashrc --group KSplash --key Theme "$(before splash)"; fi
    if [ "$(get konsolerc "Desktop Entry" DefaultProfile)" = Meatloaf.profile ]; then
        p=$(before konsole)
        if [ "$p" ]; then kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile "$p"
        else kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile --delete; fi
    fi
    for p in $PARTS; do rm -rf "${DATA:?}/$p"; done
    rm -f "$BEFORE"
    echo "Theme removed."
    exit 0
fi

mkdir -p "$CONF/dessert"
if [ ! -e "$BEFORE" ]; then
    c=$(get kdeglobals General ColorScheme) p=$(get plasmarc Theme name) s=$(get ksplashrc KSplash Theme) k=$(get konsolerc "Desktop Entry" DefaultProfile)
    # ours already, or never chosen: go back to Plasma's own
    case "$c" in ""|MeatloafDark) c=BreezeLight ;; esac
    case "$p" in ""|meatloaf) p=default ;; esac
    case "$s" in ""|org.carlo.meatloaf) s=org.kde.breeze.desktop ;; esac
    case "$k" in Meatloaf.profile) k= ;; esac
    printf 'colors=%s\npanels=%s\nsplash=%s\nkonsole=%s\n' "$c" "$p" "$s" "$k" > "$BEFORE"
fi

for p in $PARTS; do
    mkdir -p "$(dirname "$DATA/$p")"
    rm -rf "${DATA:?}/$p"; cp -r "$p" "$DATA/$p"
done

plasma-apply-colorscheme MeatloafDark
plasma-apply-desktoptheme meatloaf
kwriteconfig6 --file ksplashrc --group KSplash --key Theme org.carlo.meatloaf
kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile Meatloaf.profile
# the desert shows through this Konsole, so a maximised one must not stop it
if [ -e "$CONF/dessert/config.yaml" ]; then sed -i 's/^\( *see_through: \)""/\1konsole/' "$CONF/dessert/config.yaml"; fi
echo "Theme installed. Open a new Konsole to see it; the system monitor is among the widgets."
