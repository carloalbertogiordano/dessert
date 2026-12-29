#!/bin/sh
# Tries Dessert on the GNOME of a Fedora release, in throwaway containers without network: does it work, and when a piece of the
# shell has changed, does the desktop go on without it?    tests/gnome.sh [44|45|rawhide...]    needs podman; the first time it downloads about 1 GB
set -eu
if [ "${1:-}" != --inside ]; then
    cd "$(dirname "$0")/.."; V=${1:-45}
    podman image exists "dessert-gnome:$V" || podman build -t "dessert-gnome:$V" - <<EOF
FROM registry.fedoraproject.org/fedora:$V
RUN dnf -y install --setopt=install_weak_deps=False gnome-shell gjs dbus-daemon dbus-tools python3-pyside6 python3-dbusmock qt6-qtdeclarative qt6-qtwayland qt6-qtsvg mesa-dri-drivers mesa-libEGL mesa-libgbm adwaita-icon-theme google-noto-sans-fonts glib2 procps-ng findutils upower && dnf clean all
RUN useradd -m -u 1000 tester
EOF
    bad=0 all=
    for case in good overview copies behind scene; do
        podman run --rm --network none --security-opt label=disable $([ -e /dev/dri/renderD128 ] && echo --device /dev/dri/renderD128) -v "$PWD:/src:ro" ${OUT:+-v "$OUT:/out"} "dessert-gnome:$V" sh /src/tests/gnome.sh --inside $case & all="$all $!"
    done
    for one in $all; do wait $one || bad=1; done
    exit $bad
fi

if [ "$(id -u)" = 0 ]; then      # a system bus, then the session as a normal user
    mkdir -p /run/dbus /run/user/1000; chown 1000 /run/user/1000; chmod 700 /run/user/1000; dbus-daemon --system --fork
    python3 -m dbusmock --system --template upower >/dev/null 2>&1 & python3 -m dbusmock --system --template logind >/dev/null 2>&1 & sleep 1
    exec setpriv --reuid 1000 --regid 1000 --clear-groups env HOME=/home/tester USER=tester XDG_RUNTIME_DIR=/run/user/1000 XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=GNOME QT_FORCE_STDERR_LOGGING=1 LANG=C.UTF-8 dbus-run-session sh "$0" "$@" 2>/dev/null
fi
CASE=$2 ID=dessert@carloalbertogiordano.github.io D=~/.local/share/gnome-shell/extensions/dessert@carloalbertogiordano.github.io
sh /src/gnome/install.sh >/dev/null; printf 'place: "41.9, 12.5"\ncheck_updates: false\nscenery: desert, pyramids, nile\n' > ~/.config/dessert/config.yaml
swap() { grep -qF "$2" "$1" || { echo "nothing to break: $2"; exit 1; }; sed -i "s/$2/$3/g" "$1"; }
case $CASE in      # what a new version might take away
    good) want="desert 2 copies yes" ;;
    overview) swap $D/extension.js "prototype._updateBorderRadius !==" "prototype._gone !=="; want="desert 2 copies no" ;;
    copies) swap $D/extension.js "page._bgManager" "page._gone"; want="desert 2 copies no" ;;
    behind) swap $D/extension.js "w.set_type(" "w.set_gone("; want="desert 0 copies no" ;;
    scene) echo "}" >> $D/scene/Scene.qml; want="desert 0 copies no" ;;
esac
gsettings set org.gnome.shell enabled-extensions "['$ID']"
gsettings set org.gnome.mutter dynamic-workspaces false; gsettings set org.gnome.desktop.wm.preferences num-workspaces 3
gnome-shell --headless --unsafe-mode --wayland --virtual-monitor 1920x1080 --virtual-monitor 1280x720 > /tmp/log 2>&1 & S=$!
js() { gdbus call --session -d org.gnome.Shell -o /org/gnome/Shell -m org.gnome.Shell.Eval "$1" | sed "s/^(true, '//; s/')$//"; }
sleep 9; [ $CASE != scene ] || sleep 9      # it is tried again three times
js "Main.overview.hide()" >/dev/null; sleep 1; js "Main.overview.show()" >/dev/null; sleep 2
desert=$(js "global.get_window_actors().filter(a => a.meta_window.title?.startsWith('dessert') && a.meta_window.window_type === 1).length")
loose=$(js "global.get_window_actors().filter(a => a.meta_window.title?.startsWith('dessert') && a.meta_window.window_type !== 1).length")
copies=$(js "(function f(a) { return !!a._dessert || a.get_children().some(f); })(Main.layoutManager.overviewGroup) ? 'yes' : 'no'" | tr -d '"')
overview=$(js "Main.overview.visible && !Main.overview._overview?.controls.get_children().every(c => !c.visible)")
land=ok; if [ $CASE = good ]; then      # each workspace its landscape
    js "global.workspace_manager.get_workspace_by_index(1).activate(global.get_current_time())" >/dev/null; sleep 3
    [ "$(grep -c 'landscape pyramids' /tmp/log)" = 2 ] || land="$(grep -c 'landscape pyramids' /tmp/log) of 2 monitors changed landscape"
fi
state=$(gnome-extensions info $ID | sed -n 's/ *State: //p')
[ ! -d /out ] || gdbus call --session -d org.gnome.Shell.Screenshot -o /org/gnome/Shell/Screenshot -m org.gnome.Shell.Screenshot.Screenshot false false /out/$CASE.png >/dev/null
got="desert $desert copies $copies"; verdict=FAILED
kill -0 $S && [ "$got" = "$want" ] && [ "$loose" = 0 ] && [ "$overview" = true ] && [ "$state" = ACTIVE ] && [ "$land" = ok ] && verdict=ok
gnome-extensions disable $ID; sleep 1; ! pgrep -f host.py >/dev/null || verdict="FAILED, host.py is still there"
echo "$(gnome-shell --version), $CASE: $got, overview $overview, $state, landscapes $land: $verdict"
[ "$verdict" = ok ] || { grep -vE 'declaration|xkb' /tmp/log | grep -iE 'dessert|JS ERROR|TypeError|qml' | head -12; exit 1; }
