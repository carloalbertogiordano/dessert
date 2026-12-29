#!/bin/sh
# Tries Dessert on the Plasma of a Fedora release, in throwaway containers without network: does it work, and when a module of KDE
# is gone, does the desert go on without it?    tests/plasma.sh [43|44|45|rawhide...]    needs podman; the first time it downloads about 1 GB
set -eu
if [ "${1:-}" != --inside ]; then
    cd "$(dirname "$0")/.."; V=${1:-45}
    podman image exists "dessert-plasma:$V" || podman build -t "dessert-plasma:$V" - <<EOF
FROM registry.fedoraproject.org/fedora:$V
RUN dnf -y install --setopt=install_weak_deps=False plasma-workspace plasma-desktop kwin kscreenlocker qt6-qttools dbus-daemon dbus-tools python3-dbusmock mesa-dri-drivers mesa-libEGL mesa-libgbm libglvnd-gles google-noto-sans-fonts procps-ng findutils upower util-linux konsole spectacle && dnf clean all
RUN useradd -m -u 1000 tester
EOF
    bad=0 all=
    for case in good motion files windows power desks scene; do
        podman run --rm --network none --cap-add SYS_NICE --security-opt label=disable $([ -e /dev/dri/renderD128 ] && echo --device /dev/dri/renderD128) -v "$PWD:/src:ro" ${OUT:+-v "$OUT:/out"} "dessert-plasma:$V" sh /src/tests/plasma.sh --inside $case & all="$all $!"
    done
    for one in $all; do wait $one || bad=1; done
    exit $bad
fi

if [ "$(id -u)" = 0 ]; then      # a system bus, then the session as a normal user
    mkdir -p /run/dbus /run/user/1000; chown 1000 /run/user/1000; chmod 700 /run/user/1000; dbus-daemon --system --fork
    python3 -m dbusmock --system --template upower >/dev/null 2>&1 & python3 -m dbusmock --system --template logind >/dev/null 2>&1 & sleep 1
    exec setpriv --reuid 1000 --regid 1000 --clear-groups env HOME=/home/tester USER=tester XDG_RUNTIME_DIR=/run/user/1000 XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=KDE KDE_FULL_SESSION=true KDE_SESSION_VERSION=6 QT_FORCE_STDERR_LOGGING=1 LANG=C.UTF-8 dbus-run-session sh "$0" "$@" 2>/dev/null
fi
trap '[ "${verdict:-}" ] || { echo "$2: FAILED, the session did not get to the end"; tail -n 3 /tmp/kwin /tmp/log; }' EXIT
CASE=$2 U=~/.local/share/plasma/wallpapers/io.github.carloalbertogiordano.dessert/contents/ui
cd /src; sh ./install.sh --no-wallpaper >/dev/null; printf 'place: "41.9, 12.5"\ncheck_updates: false\nnonsense: 1\nrest:\n  see_through: ""\n' > ~/.config/dessert/config.yaml
gone() { grep -q "$2" $1 || { echo "nothing to break: $2"; exit 1; }; sed -i "s/$2/&.gone/" $1; }
scene=yes settings=yes rest=yes apart=yes
case $CASE in      # what a new version might take away
    motion) gone "$U/watch-*/Motion.qml" org.kde.kirigami ;;
    files) gone "$U/watch-*/Files.qml" org.kde.plasma.plasma5support; settings=no ;;
    windows) gone "$U/watch-*/Windows.qml" org.kde.taskmanager; rest=no apart=no ;;
    power) gone "$U/watch-*/Power.qml" org.kde.plasma.private.battery ;;
    desks) gone "$U/watch-*/Desks.qml" org.kde.layershell; apart=no ;;
    scene) echo "}" >> $U/Scene.qml; scene=no settings=no rest=no apart=no ;;
esac
export WAYLAND_DISPLAY=wayland-0
QT_LOGGING_RULES=js.debug=true kwin_wayland --virtual --width 1280 --height 720 --no-lockscreen --socket wayland-0 > /tmp/kwin 2>&1 &
for _ in 1 2 3 4 5 6 7 8 9 10; do [ -e "$XDG_RUNTIME_DIR"/wayland-0 ] && break; sleep .5; done
plasmashell --no-respawn > /tmp/log 2>&1 & S=$!
sleep 8; ~/.local/bin/dessert set-wallpaper; sleep 7
spectacle -b -n -f -o /tmp/shot.png >/dev/null 2>&1 & sleep 4
[ ! -d /out ] || cp /tmp/shot.png /out/$CASE.png
seen=$(python3 - <<'P'
import struct, zlib
try: d = open("/tmp/shot.png", "rb").read()
except OSError: raise SystemExit(print("no picture"))
w, h, _, kind = struct.unpack(">IIBB", d[16:26]); n, i, z = {2: 3, 6: 4}[kind], 8, b""
while i < len(d):
    size, t = struct.unpack(">I4s", d[i:i + 8]); z += d[i + 8:i + 8 + size] if t == b"IDAT" else b""; i += size + 12
z, row, light = zlib.decompress(z), bytearray(w * n), []
for y in range(h * 3 // 4):      # undo the filters of the PNG; the panel is further down
    f, line = z[y * (w * n + 1)], bytearray(z[y * (w * n + 1) + 1:(y + 1) * (w * n + 1)])
    for x in range(len(line) if f else 0):
        a, b, c = line[x - n] if x >= n else 0, row[x], row[x - n] if x >= n else 0; p = a + b - c
        line[x] = line[x] + (0, a, b, (a + b) // 2, min((a, b, c), key=lambda v: abs(p - v)))[f] & 255
    row = line; light.append(sum(row[0::n]) / w)
print("drawn" if max(light) > 40 and max(light) - min(light) > 15 else "black")
P
)
# on the second virtual desktop there is the second landscape
desk=org.kde.KWin.VirtualDesktopManager; qdbus-qt6 org.kde.KWin /VirtualDesktopManager $desk.createDesktop 1 two >/dev/null; sleep 1; qdbus-qt6 org.kde.KWin /KWin setCurrentDesktop 2 >/dev/null; sleep 9
# and each desktop has a window of its own, that KWin keeps there (watch/desks.js): the live one here, a picture on the other
echo 'print("WHERE", workspace.windowList().filter(w => w.desktopWindow).map(w => w.onAllDesktops ? "all" : w.desktops.map(d => workspace.desktops.indexOf(d) + 1).join("+")).sort().join(" "))' > /tmp/where.js
QD="qdbus-qt6 org.kde.KWin /Scripting org.kde.kwin.Scripting"; $QD.loadScript /tmp/where.js where >/dev/null; $QD.start; sleep 1; grep -q "WHERE 1 2$" /tmp/kwin && where=yes || where=no
[ ! -d /out ] || { spectacle -b -n -f -o /out/$CASE-2.png >/dev/null 2>&1 & sleep 3; }
konsole --fullscreen >/dev/null 2>&1 & sleep 6
has() { grep -q "$1" /tmp/log && echo yes || echo no; }
got="scene $(has 'dessert: scene loaded') settings $(has 'dessert: config.yaml') rest $(has 'dessert: asleep') second desktop $(has 'dessert: landscape pyramids') apart $where"; verdict=FAILED
kill -0 $S && [ "$got" = "scene $scene settings $settings rest $rest second desktop $rest apart $apart" ] && [ "$seen" = drawn ] && verdict=ok
echo "$(rpm -q --qf 'Plasma %{version}' plasma-workspace), $(rpm -q --qf 'Qt %{version}' qt6-qtdeclarative), $CASE: $got, $seen: $verdict"
[ ! -d /out ] || cp /tmp/log /out/$CASE.log
[ "$verdict" = ok ] || { grep -iE 'dessert|not installed' /tmp/log | head -12; tail -3 /tmp/kwin; exit 1; }
