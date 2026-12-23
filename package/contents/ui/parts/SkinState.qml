import QtQuick
import "../lib/dunes.js" as Dunes

Item {      // moves with the common clock and never keeps it running on its own
    id: skin
    property real drift: 0
    readonly property real shadow: root.clamp(root.cloud * 6, 0, 1) * (0.62 * root.clamp((root.elev + 1) / 6, 0, 1) + 0.42 * root.nightness * root.moonLight)
    // the clouds over the sand (clouds.frag): worked out on strips wider than the screen, then only slid; again when the wind has used up the spare part
    readonly property var strips: Dunes.strips(root.field, root.height)
    property vector4d high: Qt.vector4d(strips[0][0], strips[1][0], strips[2][0], strips[3][0])
    property vector4d low: Qt.vector4d(strips[0][1], strips[1][1], strips[2][1], strips[3][1])
    property vector2d near: Qt.vector2d(strips[4][0], strips[4][1])
    readonly property real spare: 1.5
    readonly property real slip: sheet.back - (drift - sheet.from)
    readonly property alias clouds: strip
    function gather() { sheet.back = root.windVx > 0 ? spare - 0.05 : 0.05; sheet.from = drift; strip.scheduleUpdate() }
    onStripsChanged: gather()
    ShaderEffect {
        id: sheet
        property real from: 0
        property real back: 0
        property real spare: skin.spare
        property vector4d high: skin.high
        property vector4d low: skin.low
        property vector2d near: skin.near
        width: 1024; height: 800; blending: false
        fragmentShader: Qt.resolvedUrl("../shaders/clouds.frag.qsb")
    }
    ShaderEffectSource { id: strip; sourceItem: sheet; hideSource: true; visible: false; live: false; smooth: true; width: 1024; height: 800; textureSize: Qt.size(1024, 800) }
    property real rip: 0
    property real next: 60
    property real tread: 0
    property int k: 0
    property vector4d av0: Qt.vector4d(0, 0, -1, 0)
    property vector4d av1: Qt.vector4d(0, 0, -1, 0)
    property vector4d av2: Qt.vector4d(0, 0, -1, 0)
    function older(a, dt) { return a.z < 0 || a.z > 110 ? Qt.vector4d(0, 0, -1, 0) : Qt.vector4d(a.x, a.y, a.z + dt, a.w) }
    function slide(at) {
        const s = root.height / 1080, F = root.field.layers[4], x = at ?? F.summit[0] + root.width * (0.012 + 0.13 * Math.random())
        const a = Qt.vector4d(x / s, F.crestAt(x) / s + 2, 0, Math.random() * 90), i = k++ % 3
        if (i === 0) av0 = a; else if (i === 1) av1 = a; else av2 = a
    }
    Connections {
        target: root; enabled: root.field.layers.length > 4
        function onBeat(dt) {
            if (skin.slip < 0 || skin.slip > skin.spare) skin.gather()
            // shortcut: wraps with one visible hop about twice a day, keeps the noise precise
            skin.drift = (skin.drift + root.windVx * 0.0011 * dt) % 1000
            skin.rip = (skin.rip - root.windDir * Math.max(0, root.gust - 16) * 0.006 * dt + 1) % 1
            if (skin.av0.z >= 0) skin.av0 = skin.older(skin.av0, dt)
            if (skin.av1.z >= 0) skin.av1 = skin.older(skin.av1, dt)
            if (skin.av2.z >= 0) skin.av2 = skin.older(skin.av2, dt)
            // by itself it only slides when a strong wind has piled up too much at the crest
            if (root.wind > 18) skin.next -= dt * root.wind / 30
            if (skin.next < 0) { skin.slide(); skin.next = 50 + 80 * Math.random() }
            // whoever walks on the crest of the front dune sends it down
            if (caravan.plane !== 3 || !caravan.visible || !caravan.walking || (skin.tread -= dt) > 0) return
            const a = root.field.layers[4].summit[0], L = caravan.under(a + root.width * 0.006, a + root.width * 0.15)
            if (L.length) { skin.slide(L[Math.floor(Math.random() * L.length)]); skin.tread = 1.5 + 3 * Math.random() }
        }
    }
}
