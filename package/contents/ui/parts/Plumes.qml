import QtQuick

Repeater {
    property int from: 0
    property int to: 0
    model: {
        const out = []
        for (const L of root.field.layers) if (L.i >= from && L.i < to)
            for (const d of L.dunes) if (d.brinkX > -20 && d.brinkX < root.width + 20)
                out.push({ bx: d.brinkX, by: L.crestAt(d.brinkX), h: Math.min(d.h, root.height * 0.1), near: L.t })
        return out
    }
    ShaderEffect {
        required property var modelData
        required property int index
        property real t: root.clock
        property real dir: root.windDir
        property real power: Math.min(1.5, Math.pow(Math.max(0, (root.gust - 21) / 20), 1.3)) * (1 - 0.7 * root.nightness)
        property real seed: index + modelData.near
        property vector2d size: Qt.vector2d(width, height)
        property real s: root.height / 1080 * (0.6 + 0.5 * modelData.near)
        property color sand: root.sandColor
        width: 4.5 * modelData.h; height: 1.4 * modelData.h
        x: dir > 0 ? modelData.bx : modelData.bx - width; y: modelData.by - 0.45 * height
        visible: root.windy && power > 0.01
        fragmentShader: "../shaders/plume.frag.qsb"
    }
}
