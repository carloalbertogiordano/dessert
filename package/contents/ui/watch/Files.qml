import QtQuick
import org.kde.plasma.plasma5support as P5

// The settings, the position found by "dessert locate" and the last known sky, read again every half minute.
// The desktop writes that sky for the lock screen, where KDE allows no network
Item {
    id: root
    signal read(string config, string position, string sky)
    function save(numbers) { sh.connectSource('d="${XDG_CACHE_HOME:-$HOME/.cache}"; echo "' + numbers.map(Number).join(" ") + '" > "$d/dessert-sky.$$" && mv "$d/dessert-sky.$$" "$d/dessert-sky"') }
    property string last: "?"
    P5.DataSource {
        id: sh
        engine: "executable"
        onNewData: (source, data) => {
            disconnectSource(source)
            if (data.stdout === root.last || data.stdout === "") return
            root.last = data.stdout
            const [c, p, s] = data.stdout.split("\n=====\n"); root.read(c || "", (p || "").trim(), (s || "").trim())
        }
    }
    Timer {
        interval: 30000; running: true; repeat: true; triggeredOnStart: true
        onTriggered: sh.connectSource('cat "${XDG_CONFIG_HOME:-$HOME/.config}/dessert/config.yaml" 2>/dev/null; printf "\\n=====\\n"; cat "${XDG_CACHE_HOME:-$HOME/.cache}/dessert-location" 2>/dev/null; printf "\\n=====\\n"; cat "${XDG_CACHE_HOME:-$HOME/.cache}/dessert-sky" 2>/dev/null')
    }
}
