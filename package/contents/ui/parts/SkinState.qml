import QtQuick

Item {      // moves with the common clock and never keeps it running on its own
    id: skin
    property real drift: 0
    property real rip: 0
    property real next: 8
    property int k: 0
    property vector4d av0: Qt.vector4d(0, 0, -1, 0)
    property vector4d av1: Qt.vector4d(0, 0, -1, 0)
    property vector4d av2: Qt.vector4d(0, 0, -1, 0)
    function older(a, dt) { return a.z < 0 || a.z > 110 ? Qt.vector4d(0, 0, -1, 0) : Qt.vector4d(a.x, a.y, a.z + dt, a.w) }
    function slide() {
        const s = root.height / 1080, F = root.field.layers[4], x = F.summit[0] + root.width * (0.012 + 0.13 * Math.random())
        const a = Qt.vector4d(x / s, F.crestAt(x) / s + 2, 0, Math.random() * 90), i = k++ % 3
        if (i === 0) av0 = a; else if (i === 1) av1 = a; else av2 = a
    }
    Connections {
        target: root; enabled: root.field.layers.length > 4
        function onBeat(dt) {
            // shortcut: wraps with one visible hop about twice a day, keeps the noise precise
            skin.drift = (skin.drift + root.windVx * 0.0011 * dt) % 1000
            skin.rip = (skin.rip - root.windDir * Math.max(0, root.gust - 16) * 0.006 * dt + 1) % 1
            if (skin.av0.z >= 0) skin.av0 = skin.older(skin.av0, dt)
            if (skin.av1.z >= 0) skin.av1 = skin.older(skin.av1, dt)
            if (skin.av2.z >= 0) skin.av2 = skin.older(skin.av2, dt)
            skin.next -= dt * (0.3 + root.wind / 30)
            if (skin.next < 0) { skin.slide(); skin.next = 14 + 22 * Math.random() }
        }
    }
}
