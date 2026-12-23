import QtQuick

// The settings, the position found by "dessert locate" and the last known sky, read again every half minute
Item {
    id: root
    signal read(string config, string position, string sky)
    function save(numbers) { host.saveSky(numbers.map(Number).join(" ")) }
    property string last: "?"
    Timer {
        interval: 30000; running: true; repeat: true; triggeredOnStart: true
        onTriggered: { const [c, p, s] = host.texts(), all = [c, p, s].join("\n"); if (all !== root.last) { root.last = all; root.read(c, p.trim(), s.trim()) } }
    }
}
