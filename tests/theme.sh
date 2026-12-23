#!/bin/sh
# Installs and removes the theme in an empty home, away from the running desktop.
set -eu
cd "$(dirname "$0")/.."
if [ "${1:-}" != inside ]; then exec dbus-run-session -- "$0" inside; fi
HOME=$(mktemp -d); export HOME QT_QPA_PLATFORM=offscreen
trap 'rm -rf "$HOME"' EXIT
export XDG_CONFIG_HOME="$HOME/.config" XDG_DATA_HOME="$HOME/.local/share" XDG_CACHE_HOME="$HOME/.cache"
export XDG_CONFIG_DIRS=/etc/xdg      # not the kdedefaults of whoever runs this
mkdir -p "$XDG_CONFIG_HOME/dessert"; cp config.example.yaml "$XDG_CONFIG_HOME/dessert/config.yaml"
is() { v=$(kreadconfig6 --file "$1" --group "$2" --key "$3"); [ "$v" = "$4" ] || { echo "$1 $3: '$v', not '$4'" >&2; exit 1; }; }

kwriteconfig6 --file kdeglobals --group General --key ColorScheme BreezeDark
kwriteconfig6 --file plasmarc --group Theme --key name Gone          # a theme deleted in the meantime
kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile Mine.profile
theme/install.sh; theme/install.sh       # twice: an update must not forget what was there before
is kdeglobals General ColorScheme MeatloafDark
is plasmarc Theme name meatloaf
is ksplashrc KSplash Theme org.carlo.meatloaf
is konsolerc "Desktop Entry" DefaultProfile Meatloaf.profile
grep -q 'see_through: konsole ' "$XDG_CONFIG_HOME/dessert/config.yaml"

kwriteconfig6 --file ksplashrc --group KSplash --key Theme Other      # chosen later: stays
theme/install.sh --uninstall
is kdeglobals General ColorScheme BreezeDark
v=$(kreadconfig6 --file plasmarc --group Theme --key name); case "$v" in ""|default) ;; *) echo "panels: $v" >&2; exit 1 ;; esac
is ksplashrc KSplash Theme Other
is konsolerc "Desktop Entry" DefaultProfile Mine.profile
[ -z "$(find "$XDG_DATA_HOME" -iname '*meatloaf*' -o -name 'org.carlo.*')" ]
echo "theme: ok"
