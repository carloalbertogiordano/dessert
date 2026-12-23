#!/bin/sh
# Installs and removes the theme in an empty home, away from the running desktop.
set -eu
cd "$(dirname "$0")/.."
if [ "${1:-}" != inside ]; then exec dbus-run-session -- "$0" inside; fi
HOME=$(mktemp -d); export HOME QT_QPA_PLATFORM=offscreen
trap 'rm -rf "$HOME"' EXIT
export XDG_CONFIG_HOME="$HOME/.config" XDG_DATA_HOME="$HOME/.local/share" XDG_CACHE_HOME="$HOME/.cache"
export XDG_CONFIG_DIRS=/etc/xdg      # not the kdedefaults of whoever runs this
unset ZSH_CUSTOM; mkdir -p "$HOME/.oh-my-zsh/custom/themes"
mkdir -p "$XDG_CONFIG_HOME/dessert"; cp config.example.yaml "$XDG_CONFIG_HOME/dessert/config.yaml"
is() { v=$(kreadconfig6 --file "$1" --group "$2" --key "$3"); [ "$v" = "$4" ] || { echo "$1 $3: '$v', not '$4'" >&2; exit 1; }; }

kwriteconfig6 --file kdeglobals --group General --key ColorScheme BreezeDark
kwriteconfig6 --file plasmarc --group Theme --key name Gone          # a theme deleted in the meantime
kwriteconfig6 --file konsolerc --group "Desktop Entry" --key DefaultProfile Mine.profile
kwriteconfig6 --file kdeglobals --group Icons --key Theme hicolor
theme/install.sh; theme/install.sh       # twice: an update must not forget what was there before
is kdeglobals General ColorScheme MeatloafDark
is plasmarc Theme name meatloaf
is ksplashrc KSplash Theme org.carlo.meatloaf
is kdeglobals Icons Theme Meatloaf
is kcminputrc Mouse cursorTheme Bibata-Modern-Meatloaf
is kdeglobals Sounds Theme deserto
[ -e "$HOME/.icons/Bibata-Modern-Meatloaf/cursors/left_ptr" ]
[ -z "$(find "$HOME" -xtype l)" ]
if command -v zsh >/dev/null; then
    zsh -fc 'setopt promptsubst; git_prompt_info() { : }; source ~/.oh-my-zsh/custom/themes/meatloaf.zsh-theme; _ml_precmd; [[ $_ml_rise -gt 0 && -n $_ml_glyph ]]'
fi
is konsolerc "Desktop Entry" DefaultProfile Meatloaf.profile
grep -q 'see_through: konsole ' "$XDG_CONFIG_HOME/dessert/config.yaml"

kwriteconfig6 --file ksplashrc --group KSplash --key Theme Other      # chosen later: stays
theme/install.sh --uninstall
is kdeglobals General ColorScheme BreezeDark
v=$(kreadconfig6 --file plasmarc --group Theme --key name); case "$v" in ""|default) ;; *) echo "panels: $v" >&2; exit 1 ;; esac
is ksplashrc KSplash Theme Other
is kdeglobals Icons Theme hicolor
is kdeglobals Sounds Theme ocean
is konsolerc "Desktop Entry" DefaultProfile Mine.profile
[ -z "$(find "$HOME" -iname '*meatloaf*' -o -name 'org.carlo.*' -o -name deserto)" ]

# the login screen, on a copy
export DESTDIR="$HOME/root"; B="$DESTDIR/usr/share/sddm/themes/breeze"
mkdir -p "$B" "$DESTDIR/var/lib/sddm"; echo mine > "$B/theme.conf.user"
theme/login.sh; theme/login.sh
grep -q dessert-night "$B/theme.conf.user" && [ -e "$B/dessert-night.jpg" ]
theme/login.sh --uninstall
[ "$(cat "$B/theme.conf.user")" = mine ] && [ "$(find "$DESTDIR" -type f | wc -l)" = 1 ]
echo "theme: ok"
